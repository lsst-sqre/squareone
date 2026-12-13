/**
 * The edit form at `/admin/github-projects/templates/[name]` without login
 * info, end to end through the real Gafaelfawr client hooks and TanStack Query
 * against a fake Gafaelfawr.
 *
 * Login info's configured scopes are the edit form's options. Its query
 * resolves to `null` on any failure rather than rejecting, so a refresh that
 * failed (the browser tab regaining focus once login info is 30 seconds old,
 * while Gafaelfawr answers 502), or a first load that failed, read as "no
 * configured scopes": the form offered only the template's own scopes, each
 * described as not configured, and a save was refused for want of a CSRF
 * token. The page states that need no network are in
 * `GitHubProjectTemplateDetailPageClient.test.tsx`.
 */
import {
  type GitHubProjectTemplate,
  type LoginInfo,
  mockGitHubProjects,
  mockGitHubProjectTemplates,
} from '@lsst-sqre/gafaelfawr-client';
import {
  focusManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import {
  act,
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';

// No Repertoire URL: the hooks fall back to Gafaelfawr's default base URL,
// which the fake below answers.
vi.mock('../../../../../hooks/useRepertoireUrl', () => ({
  useRepertoireUrl: vi.fn(() => undefined),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

// Import after mocking.
import GitHubProjectTemplateDetailPageClient from './GitHubProjectTemplateDetailPageClient';

/** Two owners, a repository pattern, and two configured scopes. */
const technote = mockGitHubProjectTemplates[0];

const LOGIN_PATH = '/auth/api/v1/login';
const TEMPLATE_PATH = `/auth/api/v1/github/project-templates/${technote.name}`;
const PROJECTS_PATH = '/auth/api/v1/github/projects';

/** Configures the template's scopes and one it does not have. */
const loginInfo: LoginInfo = {
  csrf: 'csrf-token-123',
  username: 'vera',
  scopes: ['exec:admin', 'admin:token'],
  config: {
    scopes: [
      { name: 'admin:token', description: 'Administer tokens' },
      { name: 'exec:linkcheck', description: 'Check documentation links' },
      { name: 'exec:notebook', description: 'Run notebooks' },
      { name: 'write:docverse', description: 'Publish documentation' },
    ],
  },
};

/** How the fake answers login info: as loaded, or with a 502. */
type LoginAnswer = 'ok' | 'bad-gateway';

/**
 * Stand in for Gafaelfawr: answer login info as `login` says, which a test
 * changes between fetches, the template (`technote`, or `template`), and the
 * projects. A PATCH of the template is stored and answered with the result,
 * and a DELETE answered 204. Once `gone` is set, as for a template another
 * administrator deleted, every request for the template answers 404.
 */
function fakeGafaelfawr({
  template = technote,
  login = 'ok',
}: {
  template?: GitHubProjectTemplate;
  login?: LoginAnswer;
} = {}) {
  const state = {
    template,
    login,
    loginRequests: 0,
    gone: false,
    templateRequests: 0,
    /** The bodies of the PATCHes sent, in order. */
    patches: [] as unknown[],
  };
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async (
        input: RequestInfo | URL,
        init?: RequestInit
      ): Promise<Response> => {
        const url = new URL(String(input), 'http://localhost');
        const method = init?.method ?? 'GET';
        if (url.pathname === LOGIN_PATH) {
          state.loginRequests += 1;
          return state.login === 'ok'
            ? Response.json(loginInfo)
            : new Response('Bad Gateway', {
                status: 502,
                statusText: 'Bad Gateway',
              });
        }
        if (url.pathname === TEMPLATE_PATH && method === 'GET') {
          state.templateRequests += 1;
        }
        if (url.pathname === TEMPLATE_PATH && state.gone) {
          return Response.json(
            {
              detail: [
                {
                  msg: `GitHub project template ${technote.name} not found`,
                  type: 'not_found',
                },
              ],
            },
            { status: 404 }
          );
        }
        if (url.pathname === TEMPLATE_PATH && method === 'PATCH') {
          const patch = JSON.parse(String(init?.body));
          state.patches.push(patch);
          state.template = { ...state.template, ...patch };
          return Response.json(state.template);
        }
        if (url.pathname === TEMPLATE_PATH && method === 'DELETE') {
          return new Response(null, { status: 204 });
        }
        if (url.pathname === TEMPLATE_PATH && method === 'GET') {
          return Response.json(state.template);
        }
        if (url.pathname === PROJECTS_PATH && method === 'GET') {
          return Response.json(mockGitHubProjects);
        }
        throw new Error(`Unexpected fetch: ${method} ${url.href}`);
      }
    )
  );
  return state;
}

/** The test's query client, cleared after it. */
let queryClient: QueryClient | undefined;

function renderPage() {
  queryClient = new QueryClient({
    defaultOptions: { queries: { retryDelay: 0 } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <GitHubProjectTemplateDetailPageClient templateName={technote.name} />
    </QueryClientProvider>
  );
}

/**
 * Come back to the tab once login info is stale, as an admin who left it for
 * a while does: it refetches on window focus.
 */
function returnToTabLater() {
  vi.setSystemTime(Date.now() + 60_000);
  act(() => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
  });
}

function patternField() {
  return screen.getByRole('textbox', { name: /^repository pattern/i });
}

/** The edit section, whatever it holds. */
function editSection() {
  return screen.getByRole('region', { name: 'Edit template' });
}

/** The description a scope the environment does not configure is given. */
const UNCONFIGURED = /not a configured scope in this environment/i;

async function findHeading() {
  return screen.findByRole('heading', { level: 1, name: technote.name });
}

/**
 * The rest of the page, whatever the edit section holds: the details and the
 * projects link, and the status and delete sections.
 */
async function expectRestOfPage() {
  expect(
    screen.getByRole('heading', { level: 1, name: technote.name })
  ).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'lsst-dm' })).toBeInTheDocument();
  expect(
    await screen.findByRole('link', { name: '2 projects' })
  ).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Disable template' })
  ).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Delete template' })
  ).toBeInTheDocument();
}

afterEach(() => {
  // Unmount and drop the queries first, so restoring focus below starts no
  // fetch against the real `fetch`.
  cleanup();
  queryClient?.clear();
  queryClient = undefined;
  focusManager.setFocused(undefined);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('GitHubProjectTemplateDetailPageClient without login info', () => {
  /**
   * Load the page, edit the repository pattern and add a configured scope,
   * and have a refresh of login info come back empty.
   */
  async function failLoginRefresh() {
    const gafaelfawr = fakeGafaelfawr();
    renderPage();
    await findHeading();
    await userEvent.clear(
      await screen.findByRole('textbox', { name: /^repository pattern/i })
    );
    await userEvent.type(patternField(), '^sqr-');
    await userEvent.click(
      screen.getByRole('checkbox', { name: /exec:notebook/ })
    );

    gafaelfawr.login = 'bad-gateway';
    const requestsBefore = gafaelfawr.loginRequests;
    returnToTabLater();
    const warning = await within(editSection()).findByRole('alert');
    expect(gafaelfawr.loginRequests).toBeGreaterThan(requestsBefore);
    return { gafaelfawr, warning };
  }

  test('keeps the edit form and its configured scopes under a warning when a refresh comes back empty', async () => {
    const { warning } = await failLoginRefresh();

    expect(warning).toHaveTextContent(
      /could not refresh the sign-in information/i
    );
    expect(
      within(warning).getByRole('button', { name: 'Retry' })
    ).toBeEnabled();
    expect(patternField()).toHaveValue('^sqr-');
    expect(
      screen.getByRole('checkbox', { name: /exec:notebook/ })
    ).toBeChecked();
    expect(
      screen.getByRole('checkbox', { name: /write:docverse/ })
    ).toBeChecked();
    expect(screen.queryByText(UNCONFIGURED)).not.toBeInTheDocument();
    await expectRestOfPage();
  });

  test('clears the warning on a retry that loads login info, and saves', async () => {
    const { gafaelfawr, warning } = await failLoginRefresh();

    gafaelfawr.login = 'ok';
    await userEvent.click(
      within(warning).getByRole('button', { name: 'Retry' })
    );
    await waitFor(() =>
      expect(within(editSection()).queryByRole('alert')).toBeNull()
    );
    expect(patternField()).toHaveValue('^sqr-');

    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText(/changes saved/i)).toBeInTheDocument();
    expect(gafaelfawr.patches).toEqual([
      {
        repository_pattern: '^sqr-',
        scopes: expect.arrayContaining([
          'exec:linkcheck',
          'exec:notebook',
          'write:docverse',
        ]),
      },
    ]);
  });

  test('shows a note with a retry in place of the edit form when the first load fails', async () => {
    fakeGafaelfawr({ login: 'bad-gateway' });
    renderPage();
    await findHeading();

    const section = editSection();
    expect(
      await within(section).findByText(
        /the sign-in information could not be loaded/i
      )
    ).toBeInTheDocument();
    expect(
      within(section).getByRole('button', { name: 'Retry' })
    ).toBeEnabled();
    expect(within(section).queryByRole('textbox')).not.toBeInTheDocument();
    expect(within(section).queryByRole('checkbox')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Save changes' })
    ).not.toBeInTheDocument();
    expect(screen.queryByText(UNCONFIGURED)).not.toBeInTheDocument();
    await expectRestOfPage();
  });

  test('shows the edit form once a retry of a failed first load loads login info', async () => {
    const gafaelfawr = fakeGafaelfawr({ login: 'bad-gateway' });
    renderPage();
    const section = await screen.findByRole('region', {
      name: 'Edit template',
    });
    await within(section).findByText(
      /the sign-in information could not be loaded/i
    );

    gafaelfawr.login = 'ok';
    await userEvent.click(
      within(section).getByRole('button', { name: 'Retry' })
    );

    expect(
      await screen.findByRole('textbox', { name: /^repository pattern/i })
    ).toHaveValue(technote.repository_pattern);
    expect(
      screen.getByRole('checkbox', { name: /exec:notebook/ })
    ).not.toBeChecked();
    expect(screen.queryByText(UNCONFIGURED)).not.toBeInTheDocument();
  });

  test('still describes a stored scope the environment does not configure', async () => {
    fakeGafaelfawr({
      template: { ...technote, scopes: ['write:docverse', 'read:legacy'] },
    });
    renderPage();

    expect(
      await screen.findByRole('checkbox', { name: /read:legacy/ })
    ).toBeChecked();
    expect(screen.getAllByText(UNCONFIGURED)).toHaveLength(1);
    expect(
      screen.getByRole('checkbox', { name: /exec:linkcheck/ })
    ).not.toBeChecked();
  });
});

describe('GitHubProjectTemplateDetailPageClient acting on a template deleted elsewhere', () => {
  /**
   * Load the page, then have another administrator delete the template, so
   * the page's next change to it answers 404.
   */
  async function loadThenDeleteElsewhere() {
    const gafaelfawr = fakeGafaelfawr();
    renderPage();
    await findHeading();
    gafaelfawr.gone = true;
    return gafaelfawr;
  }

  /** The page's not-found state, rather than a load failure. */
  async function expectNotFound() {
    expect(await screen.findByText(/template not found/i)).toBeInTheDocument();
    expect(
      screen.getByText(/this github project template no longer exists/i)
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/failed to load this github project template/i)
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  }

  test('shows the template as not found when a save answers 404', async () => {
    const gafaelfawr = await loadThenDeleteElsewhere();
    await userEvent.clear(
      await screen.findByRole('textbox', { name: /^repository pattern/i })
    );
    await userEvent.type(patternField(), '^sqr-');
    const requestsBefore = gafaelfawr.templateRequests;

    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await expectNotFound();
    // The 404 refetched the template; nothing focused the window.
    expect(gafaelfawr.templateRequests).toBe(requestsBefore + 1);
  });

  test('shows the template as not found when a disable answers 404', async () => {
    await loadThenDeleteElsewhere();

    await userEvent.click(
      screen.getByRole('button', { name: 'Disable template' })
    );

    await expectNotFound();
  });

  test('shows the template as not found when a delete answers 404', async () => {
    const gafaelfawr = await loadThenDeleteElsewhere();
    const requestsBefore = gafaelfawr.templateRequests;

    await userEvent.click(
      screen.getByRole('button', { name: 'Delete template' })
    );
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Delete template' })
    );

    await expectNotFound();
    // The query, paused while the delete was in flight, resumed and
    // refetched the template into its 404.
    expect(gafaelfawr.templateRequests).toBe(requestsBefore + 1);
  });
});
