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
 * load reads as loading. The other page states, which need no network, are in
 * `GitHubProjectDetailPageClient.test.tsx`.
 */
import {
  type GitHubProject,
  mockGitHubProjects,
  mockLoginInfo,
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

const PROJECT_PATH = `/auth/api/v1/github/projects/${phalanx.id}`;

/** How the fake answers the project: as stored, failing, or gone. */
type ProjectAnswer = 'project' | 'bad-gateway' | 'network-error' | 'gone';

/**
 * Stand in for Gafaelfawr: answer login info, and the project as `answer`
 * says, which a test changes between fetches.
 */
function fakeGafaelfawr() {
  const state = { answer: 'project' as ProjectAnswer, projectRequests: 0 };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL): Promise<Response> => {
      const url = new URL(String(input), 'http://localhost');
      if (url.pathname === '/auth/api/v1/login') {
        return Response.json(mockLoginInfo);
      }
      if (url.pathname === PROJECT_PATH) {
        state.projectRequests += 1;
        switch (state.answer) {
          case 'project':
            return Response.json(phalanx);
          case 'bad-gateway':
            return new Response('Bad Gateway', {
              status: 502,
              statusText: 'Bad Gateway',
            });
          case 'network-error':
            throw new TypeError('Failed to fetch');
          case 'gone':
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
      }
      throw new Error(`Unexpected fetch: ${url.href}`);
    })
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
