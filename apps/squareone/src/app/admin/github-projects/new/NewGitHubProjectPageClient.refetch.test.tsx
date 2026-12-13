/**
 * The registration form at `/admin/github-projects/new` through a refetch, end
 * to end through the real Gafaelfawr client hooks and TanStack Query against a
 * fake Gafaelfawr.
 *
 * Two refetches could unmount a half-filled form, which then came back empty:
 *
 * - Reloading the templates after their first load failed. TanStack Query
 *   clears a query's error while it refetches with no data, so a link that
 *   names a template would read as "still loading the template" again.
 * - Refreshing login info. Its query resolves to `null` on any failure rather
 *   than rejecting, so one failed refresh read as "no login info".
 *
 * These tests drive each refetch from "Reload templates", a retry, or the
 * browser tab regaining focus once the data is stale. A reload that succeeds
 * is held open until the test has looked at the page mid-reload: the fake
 * otherwise answers before the query's pending state ever renders. The page
 * states that need no network are in `NewGitHubProjectPageClient.test.tsx`.
 */
import {
  type GitHubProject,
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
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

// No Repertoire URL: the hooks fall back to Gafaelfawr's default base URL,
// which the fake below answers.
vi.mock('../../../../hooks/useRepertoireUrl', () => ({
  useRepertoireUrl: vi.fn(() => undefined),
}));

// No `adminPageScopes`: the page asks for the default, `admin:token`.
vi.mock('../../../../hooks/useStaticConfig', () => ({
  useStaticConfig: () => ({}),
}));

const mockPush = vi.fn();
let mockSearchParams = new URLSearchParams();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  useSearchParams: () => mockSearchParams,
}));

// Import after mocking.
import NewGitHubProjectPageClient from './NewGitHubProjectPageClient';

const LOGIN_PATH = '/auth/api/v1/login';
const TEMPLATES_PATH = '/auth/api/v1/github/project-templates';
const PROJECTS_PATH = '/auth/api/v1/github/projects';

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

const createdProject: GitHubProject = {
  ...mockGitHubProjects[0],
  id: 42,
  repository: 'lsst-sqre/sqr-120',
};

/** How the fake answers a GET: as stored, or with a 502. */
type Answer = 'ok' | 'bad-gateway';

function badGateway() {
  return new Response('Bad Gateway', {
    status: 502,
    statusText: 'Bad Gateway',
  });
}

/**
 * Stand in for Gafaelfawr: answer login info and the templates as the state
 * says, which a test changes between fetches, and register or provision a
 * project. `holdTemplates` keeps the next templates request open until its
 * returned release is called.
 */
function fakeGafaelfawr({
  login = 'ok',
  templates = 'ok',
}: {
  login?: Answer;
  templates?: Answer;
} = {}) {
  let templatesGate: Promise<void> | null = null;
  const state = {
    login,
    templates,
    loginRequests: 0,
    templateRequests: 0,
    /** The bodies of the projects registered or provisioned, in order. */
    posted: [] as { path: string; body: unknown }[],
    holdTemplates(): () => void {
      let release = () => {};
      templatesGate = new Promise<void>((resolve) => {
        release = resolve;
      });
      return release;
    },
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
        if (url.pathname === TEMPLATES_PATH && method === 'GET') {
          state.templateRequests += 1;
          if (templatesGate) {
            await templatesGate;
            templatesGate = null;
          }
          return state.templates === 'ok'
            ? Response.json(mockGitHubProjectTemplates)
            : badGateway();
        }
        if (method === 'POST') {
          state.posted.push({
            path: url.pathname,
            body: JSON.parse(String(init?.body)),
          });
          if (url.pathname === PROJECTS_PATH) {
            return Response.json(createdProject, { status: 201 });
          }
          if (url.pathname === `${TEMPLATES_PATH}/technote/projects`) {
            return Response.json(
              { ...createdProject, template: 'technote' },
              { status: 201 }
            );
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

function renderPage(query = '') {
  mockSearchParams = new URLSearchParams(query);
  // Retries without a delay, so a failed fetch fails at once.
  queryClient = new QueryClient({
    defaultOptions: { queries: { retryDelay: 0 } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <NewGitHubProjectPageClient />
    </QueryClientProvider>
  );
}

/**
 * Come back to the tab once the queries are stale, as an admin who left it
 * for a while does: they refetch on window focus.
 */
function returnToTabLater() {
  vi.setSystemTime(Date.now() + 60_000);
  act(() => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
  });
}

async function clickReloadTemplates() {
  await userEvent.click(
    screen.getByRole('button', { name: 'Reload templates' })
  );
}

function field(name: RegExp) {
  return screen.getByRole('textbox', { name });
}

function firstLoadNote() {
  return screen.queryByText(/templates could not be loaded/i);
}

/** Type into the fields a template keeps, and one it does not. */
async function fillInForm() {
  await userEvent.type(field(/^repository/i), 'lsst-sqre/sqr-120');
  await userEvent.type(field(/^description/i), 'The SQR-120 technote');
  await userEvent.clear(field(/^requested by/i));
  await userEvent.type(field(/^requested by/i), 'jira:DM-57329');
  await userEvent.type(field(/^workflow/i), 'docs.yaml');
}

function expectTypedValuesKept() {
  expect(field(/^repository/i)).toHaveValue('lsst-sqre/sqr-120');
  expect(field(/^description/i)).toHaveValue('The SQR-120 technote');
  expect(field(/^requested by/i)).toHaveValue('jira:DM-57329');
}

beforeEach(() => {
  mockPush.mockClear();
});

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

describe('NewGitHubProjectPageClient reloading the templates for a linked template', () => {
  test('waits for the linked template on a first visit, with no flash of the full form', async () => {
    const gafaelfawr = fakeGafaelfawr();
    const release = gafaelfawr.holdTemplates();
    renderPage('template=technote');

    expect(
      await screen.findByText('Loading the technote template…')
    ).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();

    release();
    expect(
      await screen.findByRole('region', { name: /technote template/i })
    ).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: /^workflow/i })).toBeNull();
  });

  test.each([
    ['"Reload templates"', clickReloadTemplates],
    ['a return to the tab', async () => returnToTabLater()],
  ])(
    'keeps the typed form through a reload by %s, then takes up the template',
    async (_label, reload) => {
      const gafaelfawr = fakeGafaelfawr({ templates: 'bad-gateway' });
      renderPage('template=technote');
      await waitFor(() => expect(firstLoadNote()).toBeInTheDocument());
      await fillInForm();

      gafaelfawr.templates = 'ok';
      const release = gafaelfawr.holdTemplates();
      await reload();

      // While the templates reload, the note gives way to the select, and
      // the form stays.
      await waitFor(() => expect(firstLoadNote()).not.toBeInTheDocument());
      expect(screen.queryByText(/loading the technote template/i)).toBeNull();
      expectTypedValuesKept();

      release();
      expect(
        await screen.findByRole('region', { name: /technote template/i })
      ).toBeInTheDocument();
      expectTypedValuesKept();

      await userEvent.click(
        screen.getByRole('button', { name: 'Provision project' })
      );
      await waitFor(() =>
        expect(mockPush).toHaveBeenCalledWith(
          `/admin/github-projects/${createdProject.id}`
        )
      );
      expect(gafaelfawr.posted).toEqual([
        {
          path: `${TEMPLATES_PATH}/technote/projects`,
          body: {
            repository: 'lsst-sqre/sqr-120',
            description: 'The SQR-120 technote',
            requested_by: 'jira:DM-57329',
          },
        },
      ]);
    }
  );

  test.each([
    ['"Reload templates"', clickReloadTemplates],
    ['a return to the tab', async () => returnToTabLater()],
  ])(
    'keeps the typed form when a reload by %s fails again',
    async (_label, reload) => {
      const gafaelfawr = fakeGafaelfawr({ templates: 'bad-gateway' });
      renderPage('template=technote');
      await waitFor(() => expect(firstLoadNote()).toBeInTheDocument());
      await fillInForm();

      const requestsBefore = gafaelfawr.templateRequests;
      await reload();
      await waitFor(() => expect(firstLoadNote()).not.toBeInTheDocument());
      await waitFor(() => expect(firstLoadNote()).toBeInTheDocument());

      expect(gafaelfawr.templateRequests).toBeGreaterThan(requestsBefore);
      expectTypedValuesKept();
      expect(field(/^workflow/i)).toHaveValue('docs.yaml');
    }
  );

  test('keeps the typed form when the reload finds the linked template disabled', async () => {
    const gafaelfawr = fakeGafaelfawr({ templates: 'bad-gateway' });
    renderPage('template=legacy-docs');
    await waitFor(() => expect(firstLoadNote()).toBeInTheDocument());
    await fillInForm();

    gafaelfawr.templates = 'ok';
    const release = gafaelfawr.holdTemplates();
    await clickReloadTemplates();
    await waitFor(() => expect(firstLoadNote()).not.toBeInTheDocument());
    expectTypedValuesKept();

    release();
    expect(
      await screen.findByText(/no enabled template is named/i)
    ).toHaveTextContent('legacy-docs');
    expectTypedValuesKept();
    expect(field(/^workflow/i)).toHaveValue('docs.yaml');
    expect(
      screen.getByRole('button', { name: /register project/i })
    ).toBeInTheDocument();
  });
});

describe('NewGitHubProjectPageClient refreshing login info', () => {
  /** Load the page, fill in the form, and have a refresh of login info fail. */
  async function failLoginRefresh() {
    const gafaelfawr = fakeGafaelfawr();
    renderPage();
    await userEvent.type(
      await screen.findByRole('textbox', { name: /^repository/i }),
      'lsst-sqre/sqr-120'
    );
    await userEvent.click(
      screen.getByRole('checkbox', { name: /exec:linkcheck/ })
    );

    gafaelfawr.login = 'bad-gateway';
    const requestsBefore = gafaelfawr.loginRequests;
    returnToTabLater();
    const warning = await screen.findByRole('alert');
    expect(gafaelfawr.loginRequests).toBeGreaterThan(requestsBefore);
    return { gafaelfawr, warning };
  }

  test('keeps the typed form under a warning when a refresh comes back empty', async () => {
    const { warning } = await failLoginRefresh();

    expect(warning).toHaveTextContent(
      /could not refresh the sign-in information/i
    );
    expect(
      within(warning).getByRole('button', { name: 'Retry' })
    ).toBeEnabled();
    expect(field(/^repository/i)).toHaveValue('lsst-sqre/sqr-120');
    expect(field(/^requested by/i)).toHaveValue('gafaelfawr:vera');
    expect(
      screen.getByRole('checkbox', { name: /exec:linkcheck/ })
    ).toBeChecked();
    expect(
      screen.queryByText(/failed to load authentication information/i)
    ).not.toBeInTheDocument();
  });

  test('refuses a submit without a CSRF token, keeping the input', async () => {
    const { gafaelfawr } = await failLoginRefresh();

    await userEvent.click(
      screen.getByRole('button', { name: /register project/i })
    );

    expect(
      await screen.findByText(/csrf token not available\. please log in again/i)
    ).toBeInTheDocument();
    expect(field(/^repository/i)).toHaveValue('lsst-sqre/sqr-120');
    expect(gafaelfawr.posted).toEqual([]);
  });

  test('clears the warning on a retry that loads login info, and registers', async () => {
    const { gafaelfawr, warning } = await failLoginRefresh();

    gafaelfawr.login = 'ok';
    await userEvent.click(
      within(warning).getByRole('button', { name: 'Retry' })
    );
    await waitFor(() =>
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    );
    expect(field(/^repository/i)).toHaveValue('lsst-sqre/sqr-120');

    await userEvent.click(
      screen.getByRole('button', { name: /register project/i })
    );
    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith(
        `/admin/github-projects/${createdProject.id}`
      )
    );
    expect(gafaelfawr.posted).toEqual([
      {
        path: PROJECTS_PATH,
        body: expect.objectContaining({
          repository: 'lsst-sqre/sqr-120',
          scopes: ['exec:linkcheck'],
        }),
      },
    ]);
  });

  test('says so, in place of the form, when the first load fails', async () => {
    fakeGafaelfawr({ login: 'bad-gateway' });
    renderPage();

    expect(
      await screen.findByText(/failed to load authentication information/i)
    ).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
