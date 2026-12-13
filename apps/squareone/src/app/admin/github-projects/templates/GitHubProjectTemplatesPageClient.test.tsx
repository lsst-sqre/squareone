import type {
  UseDeleteGitHubProjectTemplateReturn,
  UseGitHubProjectsReturn,
  UseGitHubProjectTemplatesReturn,
  UseUpdateGitHubProjectTemplateReturn,
} from '@lsst-sqre/gafaelfawr-client';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';

// Only the two listing queries and the row actions' mutations are mocked; the
// error classes the page branches on and the mock data stay real, and the row
// actions go through the real `useGitHubProjectTemplateActions`.
vi.mock('@lsst-sqre/gafaelfawr-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@lsst-sqre/gafaelfawr-client')>()),
  useGitHubProjectTemplates: vi.fn(),
  useGitHubProjects: vi.fn(),
  useUpdateGitHubProjectTemplate: vi.fn(),
  useDeleteGitHubProjectTemplate: vi.fn(),
}));

vi.mock('../../../../hooks/useRepertoireUrl', () => ({
  useRepertoireUrl: vi.fn(() => 'https://example.org/.well-known/repertoire'),
}));

// Import after mocking.
import {
  GafaelfawrError,
  mockGitHubProjects,
  mockGitHubProjectTemplates,
  useDeleteGitHubProjectTemplate,
  useGitHubProjects,
  useGitHubProjectTemplates,
  useUpdateGitHubProjectTemplate,
} from '@lsst-sqre/gafaelfawr-client';
import GitHubProjectTemplatesPageClient from './GitHubProjectTemplatesPageClient';

/** A `useGitHubProjectTemplates` return with everything at rest. */
function mockTemplatesQuery(
  overrides: Partial<UseGitHubProjectTemplatesReturn> = {}
): UseGitHubProjectTemplatesReturn {
  return {
    templates: [],
    isLoading: false,
    isPending: false,
    error: null,
    isNotConfigured: false,
    refetch: vi.fn(),
    invalidate: vi.fn(),
    ...overrides,
  };
}

/** A `useGitHubProjects` return with everything at rest. */
function mockProjectsQuery(
  overrides: Partial<UseGitHubProjectsReturn> = {}
): UseGitHubProjectsReturn {
  return {
    projects: mockGitHubProjects,
    isLoading: false,
    isPending: false,
    error: null,
    isNotConfigured: false,
    refetch: vi.fn(),
    invalidate: vi.fn(),
    ...overrides,
  };
}

/** The template named `name`'s primary row cells' text. */
function cellsOf(name: string): string[] {
  const table = screen.getByRole('table');
  const group = within(table)
    .getAllByRole('rowgroup')
    .slice(1)
    .find(
      (candidate) =>
        within(within(candidate).getAllByRole('cell')[0]).queryByText(name) !==
        null
    );
  if (!group) throw new Error(`No row for ${name}`);
  return within(within(group).getAllByRole('row')[0])
    .getAllByRole('cell')
    .map((cell) => cell.textContent ?? '');
}

/** The Projects column of the template named `name`. */
function projectCountOf(name: string): string {
  return cellsOf(name)[3];
}

/** Mocked row-action mutations, each succeeding unless told otherwise. */
function mockMutations() {
  const updateGitHubProjectTemplate = vi.fn<
    UseUpdateGitHubProjectTemplateReturn['updateGitHubProjectTemplate']
  >(async (name, patch) => ({
    ...(mockGitHubProjectTemplates.find((template) => template.name === name) ??
      mockGitHubProjectTemplates[0]),
    enabled: patch.enabled ?? true,
  }));
  const deleteGitHubProjectTemplate = vi.fn<
    UseDeleteGitHubProjectTemplateReturn['deleteGitHubProjectTemplate']
  >(async () => {});
  vi.mocked(useUpdateGitHubProjectTemplate).mockReturnValue({
    updateGitHubProjectTemplate,
    isUpdating: false,
    error: null,
    reset: vi.fn(),
  });
  vi.mocked(useDeleteGitHubProjectTemplate).mockReturnValue({
    deleteGitHubProjectTemplate,
    isDeleting: false,
    error: null,
    reset: vi.fn(),
  });
  return { updateGitHubProjectTemplate, deleteGitHubProjectTemplate };
}

/** Open the row actions menu of the template `name` and choose `item`. */
async function chooseAction(name: string, item: string) {
  await userEvent.click(
    screen.getByRole('button', { name: `Actions for ${name}` })
  );
  await userEvent.click(await screen.findByRole('menuitem', { name: item }));
}

describe('GitHubProjectTemplatesPageClient', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useGitHubProjects).mockReturnValue(mockProjectsQuery());
    mockMutations();
  });

  test('lists the templates under a page heading', () => {
    vi.mocked(useGitHubProjectTemplates).mockReturnValue(
      mockTemplatesQuery({ templates: mockGitHubProjectTemplates })
    );

    render(<GitHubProjectTemplatesPageClient />);

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'GitHub project templates',
      })
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('table')).getAllByRole('rowgroup').slice(1)
    ).toHaveLength(mockGitHubProjectTemplates.length);
  });

  test('loads the templates and every project through Repertoire discovery', () => {
    vi.mocked(useGitHubProjectTemplates).mockReturnValue(
      mockTemplatesQuery({ templates: mockGitHubProjectTemplates })
    );

    render(<GitHubProjectTemplatesPageClient />);

    expect(useGitHubProjectTemplates).toHaveBeenCalledWith(
      'https://example.org/.well-known/repertoire'
    );
    // One unfiltered request: the counts are worked out in the browser.
    expect(useGitHubProjects).toHaveBeenCalledWith(
      {},
      'https://example.org/.well-known/repertoire'
    );
  });

  test('links to the Gafaelfawr guide to provisioning projects from templates', () => {
    vi.mocked(useGitHubProjectTemplates).mockReturnValue(
      mockTemplatesQuery({ templates: mockGitHubProjectTemplates })
    );

    render(<GitHubProjectTemplatesPageClient />);

    expect(
      screen.getByRole('link', {
        name: /provisioning projects from templates/i,
      })
    ).toHaveAttribute(
      'href',
      'https://gafaelfawr.lsst.io/user-guide/github-actions.html#github-actions-provisioning'
    );
  });

  test('links to the page that creates a template', () => {
    vi.mocked(useGitHubProjectTemplates).mockReturnValue(
      mockTemplatesQuery({ templates: mockGitHubProjectTemplates })
    );

    render(<GitHubProjectTemplatesPageClient />);

    expect(screen.getByRole('link', { name: 'New template' })).toHaveAttribute(
      'href',
      '/admin/github-projects/templates/new'
    );
  });

  test('offers to create the first template when none are defined', () => {
    vi.mocked(useGitHubProjectTemplates).mockReturnValue(
      mockTemplatesQuery({ templates: [] })
    );

    render(<GitHubProjectTemplatesPageClient />);

    expect(
      screen.getByRole('link', { name: 'New template' })
    ).toBeInTheDocument();
  });

  test('offers no new template where creating one could not succeed', () => {
    vi.mocked(useGitHubProjectTemplates).mockReturnValue(
      mockTemplatesQuery({
        templates: undefined,
        error: new GafaelfawrError('Not Found', 404),
        isNotConfigured: true,
      })
    );

    const { unmount } = render(<GitHubProjectTemplatesPageClient />);
    expect(
      screen.queryByRole('link', { name: 'New template' })
    ).not.toBeInTheDocument();
    unmount();

    vi.mocked(useGitHubProjectTemplates).mockReturnValue(
      mockTemplatesQuery({
        templates: undefined,
        error: new GafaelfawrError(
          'Token does not have required scope admin:token',
          403
        ),
      })
    );
    render(<GitHubProjectTemplatesPageClient />);
    expect(
      screen.queryByRole('link', { name: 'New template' })
    ).not.toBeInTheDocument();
  });

  test('counts the projects provisioned from each template', () => {
    vi.mocked(useGitHubProjectTemplates).mockReturnValue(
      mockTemplatesQuery({ templates: mockGitHubProjectTemplates })
    );

    render(<GitHubProjectTemplatesPageClient />);

    const technoteProjects = mockGitHubProjects.filter(
      (project) => project.template === 'technote'
    ).length;
    expect(projectCountOf('technote')).toBe(String(technoteProjects));
    expect(projectCountOf('times-square')).toBe('0');
  });

  test('still lists the templates, with blank counts, when the projects fail to load', () => {
    vi.mocked(useGitHubProjectTemplates).mockReturnValue(
      mockTemplatesQuery({ templates: mockGitHubProjectTemplates })
    );
    vi.mocked(useGitHubProjects).mockReturnValue(
      mockProjectsQuery({
        projects: undefined,
        error: new GafaelfawrError('Gafaelfawr is unavailable', 500),
      })
    );

    render(<GitHubProjectTemplatesPageClient />);

    expect(projectCountOf('technote')).toBe('');
    expect(projectCountOf('times-square')).toBe('');
    // The projects request is not this page's to retry.
    expect(
      screen.queryByRole('button', { name: /retry/i })
    ).not.toBeInTheDocument();
  });

  test('leaves the counts blank while the projects load', () => {
    vi.mocked(useGitHubProjectTemplates).mockReturnValue(
      mockTemplatesQuery({ templates: mockGitHubProjectTemplates })
    );
    vi.mocked(useGitHubProjects).mockReturnValue(
      mockProjectsQuery({
        projects: undefined,
        isLoading: true,
        isPending: true,
      })
    );

    render(<GitHubProjectTemplatesPageClient />);

    expect(projectCountOf('technote')).toBe('');
  });

  test('shows a loading state before the listing resolves', () => {
    vi.mocked(useGitHubProjectTemplates).mockReturnValue(
      mockTemplatesQuery({
        templates: undefined,
        isLoading: true,
        isPending: true,
      })
    );

    render(<GitHubProjectTemplatesPageClient />);

    expect(
      screen.getByText(/loading github project templates/i)
    ).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  test('shows the loading state, not an empty list, while the first load is paused offline', () => {
    vi.mocked(useGitHubProjectTemplates).mockReturnValue(
      mockTemplatesQuery({
        templates: undefined,
        isLoading: false,
        isPending: true,
      })
    );

    render(<GitHubProjectTemplatesPageClient />);

    expect(
      screen.getByText(/loading github project templates/i)
    ).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(
      screen.queryByText(/no github project templates are defined/i)
    ).not.toBeInTheDocument();
  });

  test('shows the empty state when no templates are defined', () => {
    vi.mocked(useGitHubProjectTemplates).mockReturnValue(
      mockTemplatesQuery({ templates: [] })
    );

    render(<GitHubProjectTemplatesPageClient />);

    expect(
      screen.getByText(/no github project templates are defined/i)
    ).toBeInTheDocument();
  });

  test('explains a 404 as "token exchange is not enabled here" rather than an error', () => {
    vi.mocked(useGitHubProjectTemplates).mockReturnValue(
      mockTemplatesQuery({
        templates: undefined,
        error: new GafaelfawrError('Not Found', 404),
        isNotConfigured: true,
      })
    );

    render(<GitHubProjectTemplatesPageClient />);

    expect(
      screen.getByText(
        /github actions token exchange is not enabled in this environment/i
      )
    ).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /retry/i })
    ).not.toBeInTheDocument();
  });

  test('names the missing admin:token scope on a 403', () => {
    vi.mocked(useGitHubProjectTemplates).mockReturnValue(
      mockTemplatesQuery({
        templates: undefined,
        error: new GafaelfawrError(
          'Token does not have required scope admin:token',
          403
        ),
      })
    );

    render(<GitHubProjectTemplatesPageClient />);

    expect(screen.getByText('admin:token')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /retry/i })
    ).not.toBeInTheDocument();
  });

  test('offers a retry on any other failure', async () => {
    const refetch = vi.fn();
    vi.mocked(useGitHubProjectTemplates).mockReturnValue(
      mockTemplatesQuery({
        templates: undefined,
        error: new GafaelfawrError('Gafaelfawr is unavailable', 500),
        refetch,
      })
    );

    render(<GitHubProjectTemplatesPageClient />);

    expect(
      screen.getByText(/failed to load github project templates/i)
    ).toBeInTheDocument();
    expect(screen.getByText('Gafaelfawr is unavailable')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(refetch).toHaveBeenCalled();
  });

  test('offers a retry when the request never reached Gafaelfawr', async () => {
    const refetch = vi.fn();
    vi.mocked(useGitHubProjectTemplates).mockReturnValue(
      mockTemplatesQuery({
        templates: undefined,
        error: new TypeError('Failed to fetch'),
        refetch,
      })
    );

    render(<GitHubProjectTemplatesPageClient />);

    await userEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(refetch).toHaveBeenCalled();
  });

  describe('a failed refetch over loaded templates', () => {
    test.each([
      ['a server error', new GafaelfawrError('Bad Gateway', 502)],
      ['a 403', new GafaelfawrError('Permission denied', 403)],
      ['a network failure', new TypeError('Failed to fetch')],
    ])(
      'keeps the table when a refetch fails with %s, with a warning above it',
      (_label, error) => {
        // TanStack Query keeps the loaded templates when the refetch fails.
        vi.mocked(useGitHubProjectTemplates).mockReturnValue(
          mockTemplatesQuery({ templates: mockGitHubProjectTemplates, error })
        );

        render(<GitHubProjectTemplatesPageClient />);

        const warning = screen.getByRole('alert');
        expect(warning).toHaveTextContent(
          /could not refresh the github project templates/i
        );
        expect(warning).toHaveTextContent(error.message);
        const table = screen.getByRole('table');
        expect(
          within(table).getByRole('link', { name: 'technote' })
        ).toBeInTheDocument();
        expect(
          warning.compareDocumentPosition(table) &
            Node.DOCUMENT_POSITION_FOLLOWING
        ).toBeTruthy();
        // Not the full-page states for a listing that never loaded.
        expect(
          screen.queryByText(/failed to load github project templates/i)
        ).not.toBeInTheDocument();
        expect(screen.queryByText('admin:token')).not.toBeInTheDocument();
        expect(
          screen.getByRole('link', { name: 'New template' })
        ).toBeInTheDocument();
      }
    );

    test('retries by refetching the templates', async () => {
      const refetch = vi.fn();
      vi.mocked(useGitHubProjectTemplates).mockReturnValue(
        mockTemplatesQuery({
          templates: mockGitHubProjectTemplates,
          error: new GafaelfawrError('Bad Gateway', 502),
          refetch,
        })
      );

      render(<GitHubProjectTemplatesPageClient />);
      await userEvent.click(
        within(screen.getByRole('alert')).getByRole('button', { name: 'Retry' })
      );

      expect(refetch).toHaveBeenCalledTimes(1);
    });

    test('drops the warning once a later fetch succeeds', () => {
      vi.mocked(useGitHubProjectTemplates).mockReturnValue(
        mockTemplatesQuery({
          templates: mockGitHubProjectTemplates,
          error: new GafaelfawrError('Bad Gateway', 502),
        })
      );
      const { rerender } = render(<GitHubProjectTemplatesPageClient />);
      expect(screen.getByRole('alert')).toBeInTheDocument();

      vi.mocked(useGitHubProjectTemplates).mockReturnValue(
        mockTemplatesQuery({ templates: mockGitHubProjectTemplates })
      );
      rerender(<GitHubProjectTemplatesPageClient />);

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.getByRole('table')).toBeInTheDocument();
    });

    test('still says token exchange is not enabled when a refetch answers 404', () => {
      vi.mocked(useGitHubProjectTemplates).mockReturnValue(
        mockTemplatesQuery({
          templates: mockGitHubProjectTemplates,
          error: new GafaelfawrError('Not Found', 404),
          isNotConfigured: true,
        })
      );

      render(<GitHubProjectTemplatesPageClient />);

      expect(
        screen.getByText(
          /github actions token exchange is not enabled in this environment/i
        )
      ).toBeInTheDocument();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });
  });

  test('links each template to its page', () => {
    vi.mocked(useGitHubProjectTemplates).mockReturnValue(
      mockTemplatesQuery({ templates: mockGitHubProjectTemplates })
    );

    render(<GitHubProjectTemplatesPageClient />);

    expect(screen.getByRole('link', { name: 'technote' })).toHaveAttribute(
      'href',
      '/admin/github-projects/templates/technote'
    );
  });

  test('makes its row changes through Repertoire discovery', () => {
    vi.mocked(useGitHubProjectTemplates).mockReturnValue(
      mockTemplatesQuery({ templates: mockGitHubProjectTemplates })
    );

    render(<GitHubProjectTemplatesPageClient />);

    expect(useUpdateGitHubProjectTemplate).toHaveBeenCalledWith(
      'https://example.org/.well-known/repertoire'
    );
    expect(useDeleteGitHubProjectTemplate).toHaveBeenCalledWith(
      'https://example.org/.well-known/repertoire'
    );
  });

  test('disables a template from its row without asking', async () => {
    const { updateGitHubProjectTemplate } = mockMutations();
    vi.mocked(useGitHubProjectTemplates).mockReturnValue(
      mockTemplatesQuery({ templates: mockGitHubProjectTemplates })
    );

    render(<GitHubProjectTemplatesPageClient />);
    await chooseAction('technote', 'Disable');

    expect(updateGitHubProjectTemplate).toHaveBeenCalledWith('technote', {
      enabled: false,
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('enables a disabled template from its row', async () => {
    const { updateGitHubProjectTemplate } = mockMutations();
    vi.mocked(useGitHubProjectTemplates).mockReturnValue(
      mockTemplatesQuery({ templates: mockGitHubProjectTemplates })
    );

    render(<GitHubProjectTemplatesPageClient />);
    await chooseAction('legacy-docs', 'Enable');

    expect(updateGitHubProjectTemplate).toHaveBeenCalledWith('legacy-docs', {
      enabled: true,
    });
  });

  test('deletes a template once the admin confirms', async () => {
    const { deleteGitHubProjectTemplate } = mockMutations();
    vi.mocked(useGitHubProjectTemplates).mockReturnValue(
      mockTemplatesQuery({ templates: mockGitHubProjectTemplates })
    );

    render(<GitHubProjectTemplatesPageClient />);
    await chooseAction('legacy-docs', 'Delete');
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Delete template' })
    );

    await waitFor(() =>
      expect(deleteGitHubProjectTemplate).toHaveBeenCalledWith('legacy-docs')
    );
  });

  test('shows the conflict for a template with projects, advising to disable it', async () => {
    const { deleteGitHubProjectTemplate } = mockMutations();
    deleteGitHubProjectTemplate.mockRejectedValue(
      new GafaelfawrError(
        'GitHub project template technote is used by 2 projects and cannot be deleted, disable it instead',
        409,
        undefined,
        { errorType: 'template_in_use', loc: ['path', 'name'] }
      )
    );
    vi.mocked(useGitHubProjectTemplates).mockReturnValue(
      mockTemplatesQuery({ templates: mockGitHubProjectTemplates })
    );

    render(<GitHubProjectTemplatesPageClient />);
    await chooseAction('technote', 'Delete');
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Delete template' })
    );

    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent(/used by 2 projects/);
    expect(alert).toHaveTextContent(/to retire the template, disable it/i);
  });

  test('names the missing scope when Gafaelfawr refuses a disable', async () => {
    const { updateGitHubProjectTemplate } = mockMutations();
    updateGitHubProjectTemplate.mockRejectedValue(
      new GafaelfawrError('Permission denied', 403)
    );
    vi.mocked(useGitHubProjectTemplates).mockReturnValue(
      mockTemplatesQuery({ templates: mockGitHubProjectTemplates })
    );

    render(<GitHubProjectTemplatesPageClient />);
    await chooseAction('technote', 'Disable');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /could not disable technote: .*admin:token/i
    );
  });
});
