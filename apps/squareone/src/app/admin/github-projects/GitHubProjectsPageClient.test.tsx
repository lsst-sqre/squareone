import type {
  UseDeleteGitHubProjectReturn,
  UseGitHubProjectsReturn,
  UseUpdateGitHubProjectReturn,
} from '@lsst-sqre/gafaelfawr-client';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';

// Only the listing query and the row actions' mutations are mocked; the error
// classes the page branches on and the mock projects stay real. The rows
// changing as Gafaelfawr answers, through the real hooks, is covered in
// `GitHubProjectsPageClient.actions.test.tsx`.
vi.mock('@lsst-sqre/gafaelfawr-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@lsst-sqre/gafaelfawr-client')>()),
  useGitHubProjects: vi.fn(),
  useUpdateGitHubProject: vi.fn(),
  useDeleteGitHubProject: vi.fn(),
}));

vi.mock('../../../hooks/useRepertoireUrl', () => ({
  useRepertoireUrl: vi.fn(() => 'https://example.org/.well-known/repertoire'),
}));

// The repository filter lives in the URL's `q` parameter.
let mockSearchParams = new URLSearchParams();
vi.mock('next/navigation', () => ({
  usePathname: () => '/admin/github-projects',
  useSearchParams: () => mockSearchParams,
}));

// Import after mocking.
import {
  GafaelfawrError,
  mockGitHubProjects,
  useDeleteGitHubProject,
  useGitHubProjects,
  useUpdateGitHubProject,
} from '@lsst-sqre/gafaelfawr-client';
import { useRepertoireUrl } from '../../../hooks/useRepertoireUrl';
import GitHubProjectsPageClient from './GitHubProjectsPageClient';

/** A `useGitHubProjects` return with everything at its resting value. */
function mockQuery(
  overrides: Partial<UseGitHubProjectsReturn> = {}
): UseGitHubProjectsReturn {
  return {
    projects: [],
    isLoading: false,
    isPending: false,
    error: null,
    isNotConfigured: false,
    refetch: vi.fn(),
    invalidate: vi.fn(),
    ...overrides,
  };
}

/** The repositories of the projects the table lists. */
function listedRepositories(): string[] {
  const table = screen.getByRole('table');
  return within(table)
    .getAllByRole('rowgroup')
    .slice(1)
    .map(
      (group) =>
        within(within(group).getAllByRole('cell')[0]).getByText(
          /^[^/\s]+\/\S+$/
        ).textContent ?? ''
    );
}

/** Mocked row-action mutations, each succeeding unless told otherwise. */
function mockMutations() {
  const updateGitHubProject = vi.fn<
    UseUpdateGitHubProjectReturn['updateGitHubProject']
  >(async (projectId, patch) => ({
    ...(mockGitHubProjects.find((project) => project.id === projectId) ??
      mockGitHubProjects[0]),
    ...patch,
    max_lifetime: 'PT1H',
  }));
  const deleteGitHubProject = vi.fn<
    UseDeleteGitHubProjectReturn['deleteGitHubProject']
  >(async () => {});
  vi.mocked(useUpdateGitHubProject).mockReturnValue({
    updateGitHubProject,
    isUpdating: false,
    error: null,
    reset: vi.fn(),
  });
  vi.mocked(useDeleteGitHubProject).mockReturnValue({
    deleteGitHubProject,
    isDeleting: false,
    error: null,
    reset: vi.fn(),
  });
  return { updateGitHubProject, deleteGitHubProject };
}

/** Open the row actions menu of `repository` and choose `item`. */
async function chooseAction(repository: string, item: string) {
  await userEvent.click(
    screen.getByRole('button', { name: `Actions for ${repository}` })
  );
  await userEvent.click(await screen.findByRole('menuitem', { name: item }));
}

describe('GitHubProjectsPageClient', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParams = new URLSearchParams();
    window.history.replaceState(null, '', '/admin/github-projects');
    mockMutations();
  });

  test('lists the registered projects', () => {
    vi.mocked(useGitHubProjects).mockReturnValue(
      mockQuery({ projects: mockGitHubProjects })
    );

    render(<GitHubProjectsPageClient />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'GitHub projects' })
    ).toBeInTheDocument();
    expect(listedRepositories()).toHaveLength(mockGitHubProjects.length);
  });

  test('lists every project, resolving Gafaelfawr through Repertoire discovery', () => {
    vi.mocked(useGitHubProjects).mockReturnValue(
      mockQuery({ projects: mockGitHubProjects })
    );

    render(<GitHubProjectsPageClient />);

    expect(useRepertoireUrl).toHaveBeenCalled();
    // No server-side filters: the repository filter narrows the whole list in
    // the browser.
    expect(useGitHubProjects).toHaveBeenCalledWith(
      {},
      'https://example.org/.well-known/repertoire'
    );
  });

  test('links to the Gafaelfawr guide to GitHub Actions token exchange', () => {
    vi.mocked(useGitHubProjects).mockReturnValue(
      mockQuery({ projects: mockGitHubProjects })
    );

    render(<GitHubProjectsPageClient />);

    expect(
      screen.getByRole('link', { name: /github actions token exchange/i })
    ).toHaveAttribute(
      'href',
      'https://gafaelfawr.lsst.io/user-guide/github-actions.html'
    );
  });

  test('links to the page that registers a project', () => {
    vi.mocked(useGitHubProjects).mockReturnValue(
      mockQuery({ projects: mockGitHubProjects })
    );

    render(<GitHubProjectsPageClient />);

    expect(
      screen.getByRole('link', { name: 'Register a GitHub project' })
    ).toHaveAttribute('href', '/admin/github-projects/new');
  });

  test('offers to register the first project when none are registered', () => {
    vi.mocked(useGitHubProjects).mockReturnValue(mockQuery({ projects: [] }));

    render(<GitHubProjectsPageClient />);

    expect(
      screen.getByRole('link', { name: 'Register a GitHub project' })
    ).toBeInTheDocument();
  });

  test('offers no registration where registering could not succeed', () => {
    vi.mocked(useGitHubProjects).mockReturnValue(
      mockQuery({
        projects: undefined,
        error: new GafaelfawrError('Not Found', 404),
        isNotConfigured: true,
      })
    );

    const { unmount } = render(<GitHubProjectsPageClient />);
    expect(
      screen.queryByRole('link', { name: 'Register a GitHub project' })
    ).not.toBeInTheDocument();
    unmount();

    vi.mocked(useGitHubProjects).mockReturnValue(
      mockQuery({
        projects: undefined,
        error: new GafaelfawrError(
          'Token does not have required scope admin:token',
          403
        ),
      })
    );
    render(<GitHubProjectsPageClient />);
    expect(
      screen.queryByRole('link', { name: 'Register a GitHub project' })
    ).not.toBeInTheDocument();
  });

  test('shows a loading state before the listing resolves', () => {
    vi.mocked(useGitHubProjects).mockReturnValue(
      mockQuery({ projects: undefined, isLoading: true, isPending: true })
    );

    render(<GitHubProjectsPageClient />);

    expect(screen.getByText(/loading github projects/i)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  test('shows the loading state, not an empty list, while the first load is paused offline', () => {
    vi.mocked(useGitHubProjects).mockReturnValue(
      mockQuery({ projects: undefined, isLoading: false, isPending: true })
    );

    render(<GitHubProjectsPageClient />);

    expect(screen.getByText(/loading github projects/i)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(
      screen.queryByText(/no github projects are registered/i)
    ).not.toBeInTheDocument();
  });

  test('shows the empty state when no projects are registered', () => {
    vi.mocked(useGitHubProjects).mockReturnValue(mockQuery({ projects: [] }));

    render(<GitHubProjectsPageClient />);

    expect(
      screen.getByText(/no github projects are registered/i)
    ).toBeInTheDocument();
  });

  test('explains a 404 as "token exchange is not enabled here" rather than an error', () => {
    vi.mocked(useGitHubProjects).mockReturnValue(
      mockQuery({
        projects: undefined,
        error: new GafaelfawrError('Not Found', 404),
        isNotConfigured: true,
      })
    );

    render(<GitHubProjectsPageClient />);

    expect(
      screen.getByText(
        /github actions token exchange is not enabled in this environment/i
      )
    ).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    // Asking again would get the same answer.
    expect(
      screen.queryByRole('button', { name: /retry/i })
    ).not.toBeInTheDocument();
  });

  test('names the missing admin:token scope on a 403', () => {
    vi.mocked(useGitHubProjects).mockReturnValue(
      mockQuery({
        projects: undefined,
        error: new GafaelfawrError(
          'Token does not have required scope admin:token',
          403
        ),
      })
    );

    render(<GitHubProjectsPageClient />);

    expect(screen.getByText('admin:token')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    // A 403 is not retryable: the answer will not change on a second try.
    expect(
      screen.queryByRole('button', { name: /retry/i })
    ).not.toBeInTheDocument();
  });

  test('offers a retry on any other failure', async () => {
    const refetch = vi.fn();
    vi.mocked(useGitHubProjects).mockReturnValue(
      mockQuery({
        projects: undefined,
        error: new GafaelfawrError('Gafaelfawr is unavailable', 500),
        refetch,
      })
    );

    render(<GitHubProjectsPageClient />);

    expect(
      screen.getByText(/failed to load github projects/i)
    ).toBeInTheDocument();
    expect(screen.getByText('Gafaelfawr is unavailable')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(refetch).toHaveBeenCalled();
  });

  test('offers a retry when the request never reached Gafaelfawr', async () => {
    const refetch = vi.fn();
    vi.mocked(useGitHubProjects).mockReturnValue(
      mockQuery({
        projects: undefined,
        error: new TypeError('Failed to fetch'),
        refetch,
      })
    );

    render(<GitHubProjectsPageClient />);

    await userEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(refetch).toHaveBeenCalled();
  });

  describe('a failed refetch over loaded projects', () => {
    test.each([
      ['a server error', new GafaelfawrError('Bad Gateway', 502)],
      ['a 403', new GafaelfawrError('Permission denied', 403)],
      ['a network failure', new TypeError('Failed to fetch')],
    ])(
      'keeps the table when a refetch fails with %s, with a warning above it',
      (_label, error) => {
        // TanStack Query keeps the loaded projects when the refetch fails.
        vi.mocked(useGitHubProjects).mockReturnValue(
          mockQuery({ projects: mockGitHubProjects, error })
        );

        render(<GitHubProjectsPageClient />);

        const warning = screen.getByRole('alert');
        expect(warning).toHaveTextContent(
          /could not refresh the github projects/i
        );
        expect(warning).toHaveTextContent(error.message);
        expect(listedRepositories()).toHaveLength(mockGitHubProjects.length);
        expect(
          warning.compareDocumentPosition(screen.getByRole('table')) &
            Node.DOCUMENT_POSITION_FOLLOWING
        ).toBeTruthy();
        // Not the full-page states for a listing that never loaded.
        expect(
          screen.queryByText(/failed to load github projects/i)
        ).not.toBeInTheDocument();
        expect(screen.queryByText('admin:token')).not.toBeInTheDocument();
        expect(
          screen.getByRole('link', { name: 'Register a GitHub project' })
        ).toBeInTheDocument();
      }
    );

    test('retries by refetching the listing', async () => {
      const refetch = vi.fn();
      vi.mocked(useGitHubProjects).mockReturnValue(
        mockQuery({
          projects: mockGitHubProjects,
          error: new GafaelfawrError('Bad Gateway', 502),
          refetch,
        })
      );

      render(<GitHubProjectsPageClient />);
      await userEvent.click(
        within(screen.getByRole('alert')).getByRole('button', { name: 'Retry' })
      );

      expect(refetch).toHaveBeenCalledTimes(1);
    });

    test('drops the warning once a later fetch succeeds', () => {
      vi.mocked(useGitHubProjects).mockReturnValue(
        mockQuery({
          projects: mockGitHubProjects,
          error: new GafaelfawrError('Bad Gateway', 502),
        })
      );
      const { rerender } = render(<GitHubProjectsPageClient />);
      expect(screen.getByRole('alert')).toBeInTheDocument();

      vi.mocked(useGitHubProjects).mockReturnValue(
        mockQuery({ projects: mockGitHubProjects })
      );
      rerender(<GitHubProjectsPageClient />);

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(listedRepositories()).toHaveLength(mockGitHubProjects.length);
    });

    test('still says token exchange is not enabled when a refetch answers 404', () => {
      vi.mocked(useGitHubProjects).mockReturnValue(
        mockQuery({
          projects: mockGitHubProjects,
          error: new GafaelfawrError('Not Found', 404),
          isNotConfigured: true,
        })
      );

      render(<GitHubProjectsPageClient />);

      expect(
        screen.getByText(
          /github actions token exchange is not enabled in this environment/i
        )
      ).toBeInTheDocument();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });
  });

  test('applies the repository filter from the q parameter', () => {
    mockSearchParams = new URLSearchParams({ q: 'SQR-' });
    vi.mocked(useGitHubProjects).mockReturnValue(
      mockQuery({ projects: mockGitHubProjects })
    );

    render(<GitHubProjectsPageClient />);

    expect(
      screen.getByRole('searchbox', { name: /filter by repository/i })
    ).toHaveValue('SQR-');
    expect(listedRepositories()).toEqual([
      'lsst-sqre/sqr-062',
      'lsst-sqre/sqr-120',
    ]);
    expect(screen.getByText('Showing 2 of 5 projects')).toBeInTheDocument();
  });

  test('narrows the list as the admin types, and keeps the filter in q', async () => {
    const replaceState = vi.spyOn(window.history, 'replaceState');
    vi.mocked(useGitHubProjects).mockReturnValue(
      mockQuery({ projects: mockGitHubProjects })
    );

    render(<GitHubProjectsPageClient />);
    await userEvent.type(
      screen.getByRole('searchbox', { name: /filter by repository/i }),
      'phal'
    );

    expect(listedRepositories()).toEqual(['lsst-sqre/phalanx']);
    expect(replaceState).toHaveBeenLastCalledWith(
      null,
      '',
      '/admin/github-projects?q=phal'
    );
  });

  test('says no projects match a filter that rules them all out', () => {
    mockSearchParams = new URLSearchParams({ q: 'no-such-repo' });
    vi.mocked(useGitHubProjects).mockReturnValue(
      mockQuery({ projects: mockGitHubProjects })
    );

    render(<GitHubProjectsPageClient />);

    expect(screen.getByText(/no projects match/i)).toBeInTheDocument();
  });

  test('makes its row changes through Repertoire discovery', () => {
    vi.mocked(useGitHubProjects).mockReturnValue(
      mockQuery({ projects: mockGitHubProjects })
    );

    render(<GitHubProjectsPageClient />);

    expect(useUpdateGitHubProject).toHaveBeenCalledWith(
      'https://example.org/.well-known/repertoire'
    );
    expect(useDeleteGitHubProject).toHaveBeenCalledWith(
      'https://example.org/.well-known/repertoire'
    );
  });

  test('disables a project once the admin confirms', async () => {
    const { updateGitHubProject } = mockMutations();
    vi.mocked(useGitHubProjects).mockReturnValue(
      mockQuery({ projects: mockGitHubProjects })
    );

    render(<GitHubProjectsPageClient />);
    await chooseAction('lsst-sqre/sqr-120', 'Disable');
    expect(updateGitHubProject).not.toHaveBeenCalled();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Disable project' })
    );

    expect(updateGitHubProject).toHaveBeenCalledWith(2, { enabled: false });
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );
  });

  test('cancelling the disable confirmation sends nothing', async () => {
    const { updateGitHubProject } = mockMutations();
    vi.mocked(useGitHubProjects).mockReturnValue(
      mockQuery({ projects: mockGitHubProjects })
    );

    render(<GitHubProjectsPageClient />);
    await chooseAction('lsst-sqre/sqr-120', 'Disable');
    await userEvent.click(
      await screen.findByRole('button', { name: /cancel/i })
    );

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );
    expect(updateGitHubProject).not.toHaveBeenCalled();
  });

  test('shows a failed disable in the confirmation', async () => {
    const { updateGitHubProject } = mockMutations();
    updateGitHubProject.mockRejectedValue(
      new GafaelfawrError('GitHub project 2 not found', 404)
    );
    vi.mocked(useGitHubProjects).mockReturnValue(
      mockQuery({ projects: mockGitHubProjects })
    );

    render(<GitHubProjectsPageClient />);
    await chooseAction('lsst-sqre/sqr-120', 'Disable');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Disable project' })
    );

    expect(
      await within(screen.getByRole('dialog')).findByRole('alert')
    ).toHaveTextContent(/this github project no longer exists/i);
  });

  test('enables a disabled project without asking', async () => {
    const { updateGitHubProject } = mockMutations();
    vi.mocked(useGitHubProjects).mockReturnValue(
      mockQuery({ projects: mockGitHubProjects })
    );

    render(<GitHubProjectsPageClient />);
    await chooseAction('lsst-sqre/old-pipeline', 'Enable');

    expect(updateGitHubProject).toHaveBeenCalledWith(4, { enabled: true });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test("shows Gafaelfawr's overlap conflict in the row when enabling", async () => {
    const { updateGitHubProject } = mockMutations();
    updateGitHubProject.mockRejectedValue(
      new GafaelfawrError(
        'Constraints overlap GitHub project 9 for lsst-sqre/old-pipeline',
        409,
        undefined,
        { errorType: 'github_project_overlap', loc: ['body', 'enabled'] }
      )
    );
    vi.mocked(useGitHubProjects).mockReturnValue(
      mockQuery({ projects: mockGitHubProjects })
    );

    render(<GitHubProjectsPageClient />);
    await chooseAction('lsst-sqre/old-pipeline', 'Enable');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not enable lsst-sqre/old-pipeline: Constraints overlap GitHub project 9 for lsst-sqre/old-pipeline'
    );
  });

  test('deletes a project once the admin confirms', async () => {
    const { deleteGitHubProject } = mockMutations();
    vi.mocked(useGitHubProjects).mockReturnValue(
      mockQuery({ projects: mockGitHubProjects })
    );

    render(<GitHubProjectsPageClient />);
    await chooseAction('lsst-sqre/phalanx', 'Delete');
    expect(deleteGitHubProject).not.toHaveBeenCalled();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Delete project' })
    );

    expect(deleteGitHubProject).toHaveBeenCalledWith(3);
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );
  });

  test('cancelling the delete confirmation sends nothing', async () => {
    const { deleteGitHubProject } = mockMutations();
    vi.mocked(useGitHubProjects).mockReturnValue(
      mockQuery({ projects: mockGitHubProjects })
    );

    render(<GitHubProjectsPageClient />);
    await chooseAction('lsst-sqre/phalanx', 'Delete');
    await userEvent.click(
      await screen.findByRole('button', { name: /cancel/i })
    );

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );
    expect(deleteGitHubProject).not.toHaveBeenCalled();
  });

  test('names the missing scope when Gafaelfawr refuses a delete', async () => {
    const { deleteGitHubProject } = mockMutations();
    deleteGitHubProject.mockRejectedValue(
      new GafaelfawrError('Token does not have required scope admin:token', 403)
    );
    vi.mocked(useGitHubProjects).mockReturnValue(
      mockQuery({ projects: mockGitHubProjects })
    );

    render(<GitHubProjectsPageClient />);
    await chooseAction('lsst-sqre/phalanx', 'Delete');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Delete project' })
    );

    expect(
      await within(screen.getByRole('dialog')).findByRole('alert')
    ).toHaveTextContent(/does not hold the admin:token scope/);
  });
});
