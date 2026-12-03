/**
 * A project already on screen at `/admin/github-projects/[id]` whose
 * background refetch fails, end to end through the real Gafaelfawr client
 * hooks and TanStack Query against a fake Gafaelfawr.
 *
 * The project query refetches when the browser tab regains focus once its
 * data is 10 seconds old. TanStack Query keeps the loaded project when that
 * refetch fails, so the page must too: an admin who comes back to the tab
 * while Gafaelfawr answers 502 keeps the edit form and what they typed in it.
 * These tests make the project stale, then focus the tab, to drive that
 * refetch. They also take the browser offline, to see that a paused first
 * load reads as loading.
 *
 * Login info, whose configured scopes are the edit form's options, refetches
 * on the same focus once it is 30 seconds old. Its query resolves to `null` on
 * any failure rather than rejecting, so a failed refresh, or a first load that
 * failed, read as "no configured scopes": the form offered only the project's
 * own scopes, each described as not configured. The last describe block covers
 * those. The other page states, which need no network, are in
 * `GitHubProjectDetailPageClient.test.tsx`.
 */
import {
  type GitHubProject,
  type LoginInfo,
  mockGitHubProjects,
} from '@lsst-sqre/gafaelfawr-client';
import {
  focusManager,
  onlineManager,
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
vi.mock('../../../../hooks/useRepertoireUrl', () => ({
  useRepertoireUrl: vi.fn(() => undefined),
}));

// The page reads only the site's base URL, for the workflow snippet.
vi.mock('../../../../hooks/useStaticConfig', () => ({
  useStaticConfig: () => ({ baseUrl: 'https://data-dev.lsst.cloud' }),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

// Import after mocking.
import GitHubProjectDetailPageClient from './GitHubProjectDetailPageClient';

/** Hand-registered, with a ref, identity fields and a 30-minute lifetime. */
const phalanx = mockGitHubProjects.find(
  (project) => project.id === 3
) as GitHubProject;

const LOGIN_PATH = '/auth/api/v1/login';
const PROJECT_PATH = `/auth/api/v1/github/projects/${phalanx.id}`;

/** Configures the scopes the project has and one it does not. */
const loginInfo: LoginInfo = {
  csrf: 'csrf-token-123',
  username: 'vera',
  scopes: ['exec:admin', 'admin:token'],
  config: {
    scopes: [
      { name: 'admin:token', description: 'Administer tokens' },
      { name: 'exec:linkcheck', description: 'Check documentation links' },
      { name: 'write:docverse', description: 'Publish documentation' },
    ],
  },
};

/** How the fake answers the project: as stored, failing, or gone. */
type ProjectAnswer = 'project' | 'bad-gateway' | 'network-error' | 'gone';

/** How the fake answers login info: as loaded, or with a 502. */
type LoginAnswer = 'ok' | 'bad-gateway';

function badGateway() {
  return new Response('Bad Gateway', {
    status: 502,
    statusText: 'Bad Gateway',
  });
}

/** Gafaelfawr's answer for the project once it is deleted. */
function projectGone() {
  return Response.json(
    {
      detail: [
        {
          msg: `GitHub project ${phalanx.id} not found`,
          type: 'not_found',
        },
      ],
    },
    { status: 404 }
  );
}

/**
 * Stand in for Gafaelfawr: answer login info as `login` says, and the project
 * (`phalanx`, or `project`) as `answer` says, which a test changes between
 * fetches. A PATCH of the project is stored and answered with the result,
 * and a DELETE answered 204; once `answer` is `gone`, both answer 404, as
 * for a project another administrator deleted.
 */
function fakeGafaelfawr({
  project = phalanx,
  login = 'ok',
}: {
  project?: GitHubProject;
  login?: LoginAnswer;
} = {}) {
  const state = {
    answer: 'project' as ProjectAnswer,
    projectRequests: 0,
    project,
    login,
    loginRequests: 0,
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
          return state.login === 'ok' ? Response.json(loginInfo) : badGateway();
        }
        if (
          url.pathname === PROJECT_PATH &&
          (method === 'PATCH' || method === 'DELETE') &&
          state.answer === 'gone'
        ) {
          return projectGone();
        }
        if (url.pathname === PROJECT_PATH && method === 'PATCH') {
          const patch = JSON.parse(String(init?.body));
          state.patches.push(patch);
          state.project = { ...state.project, ...patch };
          return Response.json(state.project);
        }
        if (url.pathname === PROJECT_PATH && method === 'DELETE') {
          return new Response(null, { status: 204 });
        }
        if (url.pathname === PROJECT_PATH) {
          state.projectRequests += 1;
          switch (state.answer) {
            case 'project':
              return Response.json(state.project);
            case 'bad-gateway':
              return badGateway();
            case 'network-error':
              throw new TypeError('Failed to fetch');
            case 'gone':
              return projectGone();
          }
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
  // Retries without a delay, so a failed refetch fails at once.
  queryClient = new QueryClient({
    defaultOptions: { queries: { retryDelay: 0 } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <GitHubProjectDetailPageClient projectId={String(phalanx.id)} />
    </QueryClientProvider>
  );
}

/**
 * Come back to the tab once the project is stale, as an admin who left it
 * for a while does: the project query refetches on window focus.
 */
function returnToTabLater() {
  vi.setSystemTime(Date.now() + 60_000);
  act(() => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
  });
}

function refField() {
  return screen.getByRole('textbox', { name: /^ref/i });
}

/** The edit section, whatever it holds. */
function editSection() {
  return screen.getByRole('region', { name: 'Edit project' });
}

/** The description a scope the environment does not configure is given. */
const UNCONFIGURED = /not a configured scope in this environment/i;

/**
 * The rest of the page, whatever the edit section holds: the details, the
 * workflow snippet, and the status and delete sections.
 */
function expectRestOfPage() {
  expect(
    screen.getByRole('heading', { level: 1, name: phalanx.repository })
  ).toBeInTheDocument();
  expect(screen.getByText('Owner ID')).toBeInTheDocument();
  expect(
    screen.getByRole('region', { name: 'Workflow snippet' })
  ).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Disable project' })
  ).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Delete project' })
  ).toBeInTheDocument();
}

afterEach(() => {
  // Unmount and drop the queries first, so restoring focus and the network
  // below starts no fetch against the real `fetch`.
  cleanup();
  queryClient?.clear();
  queryClient = undefined;
  focusManager.setFocused(undefined);
  // A test that takes the browser offline must not leave it so.
  onlineManager.setOnline(true);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('GitHubProjectDetailPageClient refetching a loaded project', () => {
  test.each([
    ['a 502', 'bad-gateway', /502 Bad Gateway/],
    ['a network failure', 'network-error', /Failed to fetch/],
  ] as const)(
    'keeps the edit form and its typed value when a refetch fails with %s',
    async (_label, answer, message) => {
      const gafaelfawr = fakeGafaelfawr();
      renderPage();
      await screen.findByRole('heading', {
        level: 1,
        name: phalanx.repository,
      });
      await userEvent.clear(refField());
      await userEvent.type(refField(), 'refs/heads/release');

      gafaelfawr.answer = answer;
      const requestsBefore = gafaelfawr.projectRequests;
      returnToTabLater();

      const warning = await screen.findByRole('alert');
      expect(gafaelfawr.projectRequests).toBeGreaterThan(requestsBefore);
      expect(warning).toHaveTextContent(
        /could not refresh this github project/i
      );
      expect(warning).toHaveTextContent(message);
      // The page, its form and what the admin typed are all still there.
      expect(
        screen.getByRole('heading', { level: 1, name: phalanx.repository })
      ).toBeInTheDocument();
      expect(refField()).toHaveValue('refs/heads/release');
      expect(
        screen.getByRole('button', { name: 'Save changes' })
      ).toBeInTheDocument();
      expect(
        screen.queryByText(/failed to load this github project/i)
      ).not.toBeInTheDocument();
    }
  );

  test('a successful retry clears the warning and keeps the typed value', async () => {
    const gafaelfawr = fakeGafaelfawr();
    renderPage();
    await screen.findByRole('heading', { level: 1, name: phalanx.repository });
    await userEvent.clear(refField());
    await userEvent.type(refField(), 'refs/heads/release');
    gafaelfawr.answer = 'bad-gateway';
    returnToTabLater();
    const warning = await screen.findByRole('alert');

    gafaelfawr.answer = 'project';
    await userEvent.click(
      within(warning).getByRole('button', { name: 'Retry' })
    );

    await waitFor(() =>
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    );
    expect(refField()).toHaveValue('refs/heads/release');
  });

  test('shows the project as not found when a refetch answers 404', async () => {
    const gafaelfawr = fakeGafaelfawr();
    renderPage();
    await screen.findByRole('heading', { level: 1, name: phalanx.repository });

    gafaelfawr.answer = 'gone';
    returnToTabLater();

    expect(await screen.findByText(/project not found/i)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Save changes' })
    ).not.toBeInTheDocument();
  });

  test('shows "Loading GitHub project…" while the first load waits offline', async () => {
    fakeGafaelfawr();
    // TanStack Query pauses, rather than sends or fails, a request made
    // offline.
    onlineManager.setOnline(false);
    renderPage();

    expect(screen.getByText(/loading github project/i)).toBeInTheDocument();
    expect(
      screen.queryByText(/failed to load this github project/i)
    ).not.toBeInTheDocument();

    act(() => onlineManager.setOnline(true));
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: phalanx.repository,
      })
    ).toBeInTheDocument();
  });
});

describe('GitHubProjectDetailPageClient acting on a project deleted elsewhere', () => {
  /**
   * Load the page, then have another administrator delete the project, so
   * the page's next change to it answers 404.
   */
  async function loadThenDeleteElsewhere() {
    const gafaelfawr = fakeGafaelfawr();
    renderPage();
    await screen.findByRole('heading', { level: 1, name: phalanx.repository });
    gafaelfawr.answer = 'gone';
    return gafaelfawr;
  }

  /** The page's not-found state, rather than a load failure. */
  async function expectNotFound() {
    expect(await screen.findByText(/project not found/i)).toBeInTheDocument();
    expect(
      screen.getByText(/this github project no longer exists/i)
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/failed to load this github project/i)
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  }

  test('shows the project as not found when a save answers 404', async () => {
    const gafaelfawr = await loadThenDeleteElsewhere();
    await userEvent.clear(refField());
    await userEvent.type(refField(), 'refs/heads/release');
    const requestsBefore = gafaelfawr.projectRequests;

    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await expectNotFound();
    // The 404 refetched the project; nothing focused the window.
    expect(gafaelfawr.projectRequests).toBe(requestsBefore + 1);
  });

  test('shows the project as not found when a disable answers 404', async () => {
    await loadThenDeleteElsewhere();

    await userEvent.click(
      screen.getByRole('button', { name: 'Disable project' })
    );
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Disable project' })
    );

    await expectNotFound();
  });

  test('shows the project as not found when a delete answers 404', async () => {
    const gafaelfawr = await loadThenDeleteElsewhere();
    const requestsBefore = gafaelfawr.projectRequests;

    await userEvent.click(
      screen.getByRole('button', { name: 'Delete project' })
    );
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Delete project' })
    );

    await expectNotFound();
    // The query, paused while the delete was in flight, resumed and
    // refetched the project into its 404.
    expect(gafaelfawr.projectRequests).toBe(requestsBefore + 1);
  });
});

describe('GitHubProjectDetailPageClient without login info', () => {
  /**
   * Load the page, edit the ref and add a configured scope, and have a
   * refresh of login info come back empty.
   */
  async function failLoginRefresh() {
    const gafaelfawr = fakeGafaelfawr();
    renderPage();
    await screen.findByRole('heading', { level: 1, name: phalanx.repository });
    await userEvent.clear(refField());
    await userEvent.type(refField(), 'refs/heads/release');
    await userEvent.click(
      screen.getByRole('checkbox', { name: /write:docverse/ })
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
    expect(refField()).toHaveValue('refs/heads/release');
    expect(
      screen.getByRole('checkbox', { name: /exec:linkcheck/ })
    ).toBeChecked();
    expect(
      screen.getByRole('checkbox', { name: /write:docverse/ })
    ).toBeChecked();
    expect(screen.queryByText(UNCONFIGURED)).not.toBeInTheDocument();
    expectRestOfPage();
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
    expect(refField()).toHaveValue('refs/heads/release');

    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText(/changes saved/i)).toBeInTheDocument();
    expect(gafaelfawr.patches).toEqual([
      {
        ref: 'refs/heads/release',
        scopes: expect.arrayContaining(['exec:linkcheck', 'write:docverse']),
      },
    ]);
  });

  test('shows a note with a retry in place of the edit form when the first load fails', async () => {
    fakeGafaelfawr({ login: 'bad-gateway' });
    renderPage();
    await screen.findByRole('heading', { level: 1, name: phalanx.repository });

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
    expectRestOfPage();
  });

  test('shows the edit form once a retry of a failed first load loads login info', async () => {
    const gafaelfawr = fakeGafaelfawr({ login: 'bad-gateway' });
    renderPage();
    const section = await screen.findByRole('region', { name: 'Edit project' });
    await within(section).findByText(
      /the sign-in information could not be loaded/i
    );

    gafaelfawr.login = 'ok';
    await userEvent.click(
      within(section).getByRole('button', { name: 'Retry' })
    );

    expect(await screen.findByRole('textbox', { name: /^ref/i })).toHaveValue(
      'refs/heads/main'
    );
    expect(
      screen.getByRole('checkbox', { name: /write:docverse/ })
    ).not.toBeChecked();
    expect(screen.queryByText(UNCONFIGURED)).not.toBeInTheDocument();
  });

  test('still describes a stored scope the environment does not configure', async () => {
    fakeGafaelfawr({
      project: { ...phalanx, scopes: ['exec:linkcheck', 'read:legacy'] },
    });
    renderPage();

    expect(
      await screen.findByRole('checkbox', { name: /read:legacy/ })
    ).toBeChecked();
    expect(screen.getAllByText(UNCONFIGURED)).toHaveLength(1);
    expect(
      screen.getByRole('checkbox', { name: /write:docverse/ })
    ).not.toBeChecked();
  });
});
