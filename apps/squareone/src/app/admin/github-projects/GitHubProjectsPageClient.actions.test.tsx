/**
 * Disabling, enabling and deleting GitHub projects from
 * `/admin/github-projects`, through the real Gafaelfawr client hooks and
 * TanStack Query against a fake Gafaelfawr that holds the listing's refresh
 * after each change, so the tests see a row change when Gafaelfawr confirms
 * the change rather than when the refresh lands. The call shapes and failure
 * copy, which need no network, are in `GitHubProjectsPageClient.test.tsx`.
 */
import {
  type GitHubProject,
  mockGitHubProjects,
  mockLoginInfo,
} from '@lsst-sqre/gafaelfawr-client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

// No Repertoire URL: the hooks fall back to Gafaelfawr's default base URL,
// which the fake below answers.
vi.mock('../../../hooks/useRepertoireUrl', () => ({
  useRepertoireUrl: vi.fn(() => undefined),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/admin/github-projects',
  useSearchParams: () => new URLSearchParams(),
}));

// Import after mocking.
import GitHubProjectsPageClient from './GitHubProjectsPageClient';

const PROJECTS_PATH = '/auth/api/v1/github/projects';

/** A request the fake answered with a change: its method, path and body. */
type Change = { method: string; path: string; body: unknown };

/**
 * Stand in for Gafaelfawr: answer login info, list the projects, and change
 * one with `PATCH` or `DELETE`. Every listing request after the first is held
 * until `releaseRefresh()`, and answered with the projects as they are then.
 * Enabling a project whose id is in `overlapping` answers 409, as Gafaelfawr
 * does for a project that would overlap another enabled one.
 * `deleteElsewhere(id)` deletes a project behind the page's back, as another
 * administrator would, so a change to it answers 404.
 */
function fakeGafaelfawr({ overlapping = [] as number[] } = {}) {
  let stored: GitHubProject[] = mockGitHubProjects.map((project) => ({
    ...project,
  }));
  let listRequests = 0;
  const changes: Change[] = [];
  let releaseRefresh: () => void = () => {};
  const refreshHeld = new Promise<void>((resolve) => {
    releaseRefresh = resolve;
  });

  vi.stubGlobal(
    'fetch',
    vi.fn(
      async (
        input: RequestInfo | URL,
        init?: RequestInit
      ): Promise<Response> => {
        const url = new URL(String(input), 'http://localhost');
        const method = (init?.method ?? 'GET').toUpperCase();
        if (method === 'GET' && url.pathname === '/auth/api/v1/login') {
          return Response.json(mockLoginInfo);
        }
        if (method === 'GET' && url.pathname === PROJECTS_PATH) {
          listRequests += 1;
          if (listRequests > 1) await refreshHeld;
          return Response.json(stored);
        }
        const id = Number(url.pathname.slice(PROJECTS_PATH.length + 1));
        if (
          (method === 'PATCH' || method === 'DELETE') &&
          !stored.some((project) => project.id === id)
        ) {
          changes.push({ method, path: url.pathname, body: null });
          return Response.json(
            {
              detail: [
                {
                  loc: ['path', 'project_id'],
                  msg: `GitHub project ${id} not found`,
                  type: 'not_found',
                },
              ],
            },
            { status: 404 }
          );
        }
        if (
          method === 'PATCH' &&
          url.pathname.startsWith(`${PROJECTS_PATH}/`)
        ) {
          const body = JSON.parse(String(init?.body)) as Partial<GitHubProject>;
          changes.push({ method, path: url.pathname, body });
          if (body.enabled && overlapping.includes(id)) {
            return Response.json(
              {
                detail: [
                  {
                    loc: ['body', 'enabled'],
                    msg: `Constraints overlap GitHub project 9 for ${
                      stored.find((project) => project.id === id)?.repository
                    }`,
                    type: 'github_project_overlap',
                  },
                ],
              },
              { status: 409 }
            );
          }
          stored = stored.map((project) =>
            project.id === id ? { ...project, ...body } : project
          );
          return Response.json(stored.find((project) => project.id === id));
        }
        if (
          method === 'DELETE' &&
          url.pathname.startsWith(`${PROJECTS_PATH}/`)
        ) {
          changes.push({ method, path: url.pathname, body: null });
          stored = stored.filter((project) => project.id !== id);
          return new Response(null, { status: 204 });
        }
        throw new Error(`Unexpected fetch: ${method} ${url.href}`);
      }
    )
  );

  const deleteElsewhere = (id: number) => {
    stored = stored.filter((project) => project.id !== id);
  };

  return {
    listRequests: () => listRequests,
    changes,
    releaseRefresh,
    deleteElsewhere,
  };
}

/** What the page says of a project that is gone. */
const GONE =
  'This GitHub project no longer exists. It may have been deleted by another administrator.';

function renderPage() {
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <GitHubProjectsPageClient />
    </QueryClientProvider>
  );
}

/** The project unit (primary and detail rows) of `repository`, if listed. */
function projectGroup(repository: string): HTMLElement | undefined {
  return within(screen.getByRole('table'))
    .getAllByRole('rowgroup')
    .slice(1)
    .find((group) => within(group).queryByText(repository));
}

/** Open the row actions menu of `repository` and choose `item`. */
async function chooseAction(repository: string, item: string) {
  await userEvent.click(
    await screen.findByRole('button', { name: `Actions for ${repository}` })
  );
  await userEvent.click(await screen.findByRole('menuitem', { name: item }));
}

beforeEach(() => {
  window.history.replaceState(null, '', '/admin/github-projects');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('GitHubProjectsPageClient row actions', () => {
  test('shows a project disabled as soon as Gafaelfawr confirms the disable', async () => {
    const gafaelfawr = fakeGafaelfawr();
    renderPage();

    await chooseAction('lsst-sqre/sqr-120', 'Disable');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Disable project' })
    );

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );
    // The listing's refresh is still held, yet the row shows the change.
    const group = projectGroup('lsst-sqre/sqr-120');
    expect(group && within(group).getByText('Disabled')).toBeInTheDocument();
    expect(gafaelfawr.changes).toEqual([
      { method: 'PATCH', path: `${PROJECTS_PATH}/2`, body: { enabled: false } },
    ]);
    expect(gafaelfawr.listRequests()).toBe(2);

    // The menu now offers Enable instead.
    await userEvent.click(
      screen.getByRole('button', { name: 'Actions for lsst-sqre/sqr-120' })
    );
    expect(
      await screen.findByRole('menuitem', { name: 'Enable' })
    ).toBeInTheDocument();
    gafaelfawr.releaseRefresh();
  });

  test('shows a project enabled as soon as Gafaelfawr confirms the enable', async () => {
    const gafaelfawr = fakeGafaelfawr();
    renderPage();

    await chooseAction('lsst-sqre/old-pipeline', 'Enable');

    await waitFor(() =>
      expect(screen.queryByText('Disabled')).not.toBeInTheDocument()
    );
    expect(gafaelfawr.changes).toEqual([
      { method: 'PATCH', path: `${PROJECTS_PATH}/4`, body: { enabled: true } },
    ]);
    gafaelfawr.releaseRefresh();
  });

  test('leaves a project disabled, saying why, when Gafaelfawr refuses to enable it', async () => {
    const gafaelfawr = fakeGafaelfawr({ overlapping: [4] });
    renderPage();

    await chooseAction('lsst-sqre/old-pipeline', 'Enable');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not enable lsst-sqre/old-pipeline: Constraints overlap GitHub project 9 for lsst-sqre/old-pipeline'
    );
    const group = projectGroup('lsst-sqre/old-pipeline');
    expect(group && within(group).getByText('Disabled')).toBeInTheDocument();
    gafaelfawr.releaseRefresh();
  });

  test('drops a deleted project and recounts as soon as Gafaelfawr confirms the delete', async () => {
    const gafaelfawr = fakeGafaelfawr();
    renderPage();
    expect(await screen.findByText('5 projects')).toBeInTheDocument();

    await chooseAction('lsst-sqre/phalanx', 'Delete');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Delete project' })
    );

    await waitFor(() =>
      expect(projectGroup('lsst-sqre/phalanx')).toBeUndefined()
    );
    expect(screen.getByText('4 projects')).toBeInTheDocument();
    expect(gafaelfawr.changes).toEqual([
      { method: 'DELETE', path: `${PROJECTS_PATH}/3`, body: null },
    ]);
    gafaelfawr.releaseRefresh();
  });

  test('drops a project deleted elsewhere once its enable answers 404, still saying why', async () => {
    const gafaelfawr = fakeGafaelfawr();
    renderPage();
    expect(await screen.findByText('5 projects')).toBeInTheDocument();
    gafaelfawr.deleteElsewhere(4);

    await chooseAction('lsst-sqre/old-pipeline', 'Enable');
    // Shown in the row while the listing's refresh is held.
    const group = projectGroup('lsst-sqre/old-pipeline');
    expect(
      group && (await within(group).findByRole('alert'))
    ).toHaveTextContent(`Could not enable lsst-sqre/old-pipeline: ${GONE}`);
    // The 404 refetched the listing; nothing focused the window.
    expect(gafaelfawr.listRequests()).toBe(2);
    gafaelfawr.releaseRefresh();

    await waitFor(() =>
      expect(projectGroup('lsst-sqre/old-pipeline')).toBeUndefined()
    );
    expect(screen.getByText('4 projects')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(
      `Could not enable lsst-sqre/old-pipeline: ${GONE}`
    );
  });

  test('drops a project deleted elsewhere once its delete answers 404, keeping the message in the confirmation', async () => {
    const gafaelfawr = fakeGafaelfawr();
    renderPage();
    expect(await screen.findByText('5 projects')).toBeInTheDocument();
    gafaelfawr.deleteElsewhere(3);

    await chooseAction('lsst-sqre/phalanx', 'Delete');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Delete project' })
    );
    const dialog = screen.getByRole('dialog');
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(GONE);
    expect(gafaelfawr.listRequests()).toBe(2);
    gafaelfawr.releaseRefresh();

    // The open dialog hides the listing from role queries, so wait on the
    // count, which only the refetch changes.
    expect(await screen.findByText('4 projects')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBe(dialog);
    expect(within(dialog).getByRole('alert')).toHaveTextContent(GONE);

    await userEvent.click(
      within(dialog).getByRole('button', { name: /cancel/i })
    );
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );
    expect(projectGroup('lsst-sqre/phalanx')).toBeUndefined();
  });

  test('cancelling either confirmation sends nothing to Gafaelfawr', async () => {
    const gafaelfawr = fakeGafaelfawr();
    renderPage();

    for (const [repository, item] of [
      ['lsst-sqre/sqr-120', 'Disable'],
      ['lsst-sqre/phalanx', 'Delete'],
    ]) {
      await chooseAction(repository, item);
      await userEvent.click(
        await screen.findByRole('button', { name: /cancel/i })
      );
      await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      );
    }

    expect(gafaelfawr.changes).toEqual([]);
    expect(screen.getByText('5 projects')).toBeInTheDocument();
    gafaelfawr.releaseRefresh();
  });
});
