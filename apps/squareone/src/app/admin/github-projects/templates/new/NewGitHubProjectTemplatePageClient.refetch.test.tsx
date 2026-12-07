/**
 * The template form at `/admin/github-projects/templates/new` through a
 * refresh of login info, end to end through the real Gafaelfawr client hooks
 * and TanStack Query against a fake Gafaelfawr.
 *
 * The login-info query resolves to `null` on any failure rather than
 * rejecting, so one failed refresh (the browser tab regaining focus once
 * login info is stale, while Gafaelfawr answers 502) read as "no login info"
 * and unmounted a half-filled form, which came back empty. The page states
 * that need no network are in `NewGitHubProjectTemplatePageClient.test.tsx`.
 */
import {
  type GitHubProjectTemplate,
  type LoginInfo,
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
vi.mock('../../../../../hooks/useRepertoireUrl', () => ({
  useRepertoireUrl: vi.fn(() => undefined),
}));

// No `adminPageScopes`: the page asks for the default, `admin:token`.
vi.mock('../../../../../hooks/useStaticConfig', () => ({
  useStaticConfig: () => ({}),
}));

const mockPush = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  useSearchParams: () => new URLSearchParams(),
}));

// Import after mocking.
import NewGitHubProjectTemplatePageClient from './NewGitHubProjectTemplatePageClient';

const LOGIN_PATH = '/auth/api/v1/login';
const TEMPLATES_PATH = '/auth/api/v1/github/project-templates';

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

const createdTemplate: GitHubProjectTemplate = {
  ...mockGitHubProjectTemplates[0],
  name: 'sqr',
};

/** How the fake answers login info: as loaded, or with a 502. */
type Answer = 'ok' | 'bad-gateway';

/**
 * Stand in for Gafaelfawr: answer login info as the state says, which a test
 * changes between fetches, and create a template.
 */
function fakeGafaelfawr({ login = 'ok' }: { login?: Answer } = {}) {
  const state = {
    login,
    loginRequests: 0,
    /** The bodies of the templates created, in order. */
    created: [] as unknown[],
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
        if (url.pathname === TEMPLATES_PATH && method === 'POST') {
          state.created.push(JSON.parse(String(init?.body)));
          return Response.json(createdTemplate, { status: 201 });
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
      <NewGitHubProjectTemplatePageClient />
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

function field(name: RegExp) {
  return screen.getByRole('textbox', { name });
}

/** Load the page, fill in the form, and have a refresh of login info fail. */
async function failLoginRefresh() {
  const gafaelfawr = fakeGafaelfawr();
  renderPage();
  await userEvent.type(
    await screen.findByRole('textbox', { name: /^name/i }),
    'sqr'
  );
  await userEvent.type(field(/^owners/i), 'lsst-sqre');
  await userEvent.click(
    screen.getByRole('checkbox', { name: /write:docverse/ })
  );

  gafaelfawr.login = 'bad-gateway';
  const requestsBefore = gafaelfawr.loginRequests;
  returnToTabLater();
  const warning = await screen.findByRole('alert');
  expect(gafaelfawr.loginRequests).toBeGreaterThan(requestsBefore);
  return { gafaelfawr, warning };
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

describe('NewGitHubProjectTemplatePageClient refreshing login info', () => {
  test('keeps the typed form under a warning when a refresh comes back empty', async () => {
    const { warning } = await failLoginRefresh();

    expect(warning).toHaveTextContent(
      /could not refresh the sign-in information/i
    );
    expect(
      within(warning).getByRole('button', { name: 'Retry' })
    ).toBeEnabled();
    expect(field(/^name/i)).toHaveValue('sqr');
    expect(
      screen.getByRole('checkbox', { name: /write:docverse/ })
    ).toBeChecked();
    expect(
      screen.queryByText(/failed to load authentication information/i)
    ).not.toBeInTheDocument();
  });

  test('refuses a submit without a CSRF token, keeping the input', async () => {
    const { gafaelfawr } = await failLoginRefresh();

    await userEvent.click(
      screen.getByRole('button', { name: /create template/i })
    );

    expect(
      await screen.findByText(/csrf token not available\. please log in again/i)
    ).toBeInTheDocument();
    expect(field(/^name/i)).toHaveValue('sqr');
    expect(gafaelfawr.created).toEqual([]);
  });

  test('clears the warning on a retry that loads login info, and creates', async () => {
    const { gafaelfawr, warning } = await failLoginRefresh();

    gafaelfawr.login = 'ok';
    await userEvent.click(
      within(warning).getByRole('button', { name: 'Retry' })
    );
    await waitFor(() =>
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    );
    expect(field(/^name/i)).toHaveValue('sqr');

    await userEvent.click(
      screen.getByRole('button', { name: /create template/i })
    );
    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith(
        '/admin/github-projects/templates/sqr'
      )
    );
    expect(gafaelfawr.created).toEqual([
      expect.objectContaining({
        name: 'sqr',
        owners: ['lsst-sqre'],
        scopes: ['write:docverse'],
      }),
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
