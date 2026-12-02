import type { UseGitHubProjectsReturn } from '@lsst-sqre/gafaelfawr-client';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';

// Only the listing query is mocked; the error classes the page branches on and
// the mock projects stay real.
vi.mock('@lsst-sqre/gafaelfawr-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@lsst-sqre/gafaelfawr-client')>()),
  useGitHubProjects: vi.fn(),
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
  useGitHubProjects,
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

describe('GitHubProjectsPageClient', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParams = new URLSearchParams();
    window.history.replaceState(null, '', '/admin/github-projects');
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

  test('shows a loading state before the listing resolves', () => {
    vi.mocked(useGitHubProjects).mockReturnValue(
      mockQuery({ projects: undefined, isLoading: true, isPending: true })
    );

    render(<GitHubProjectsPageClient />);

    expect(screen.getByText(/loading github projects/i)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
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
});
