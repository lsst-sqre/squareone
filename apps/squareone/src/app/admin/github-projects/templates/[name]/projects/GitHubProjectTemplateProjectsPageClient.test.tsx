import type {
  GitHubProject,
  GitHubProjectTemplate,
  UseDeleteGitHubProjectReturn,
  UseGitHubProjectsReturn,
  UseGitHubProjectTemplateReturn,
  UseUpdateGitHubProjectReturn,
} from '@lsst-sqre/gafaelfawr-client';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';

// Only the queries and the row actions' mutations are mocked; the error
// classes the page branches on and the mock data stay real, and the row
// actions go through the real `useGitHubProjectActions` over these mocks.
vi.mock('@lsst-sqre/gafaelfawr-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@lsst-sqre/gafaelfawr-client')>()),
  useGitHubProjects: vi.fn(),
  useGitHubProjectTemplate: vi.fn(),
  useUpdateGitHubProject: vi.fn(),
  useDeleteGitHubProject: vi.fn(),
}));

vi.mock('../../../../../../hooks/useRepertoireUrl', () => ({
  useRepertoireUrl: vi.fn(() => 'https://example.org/.well-known/repertoire'),
}));

// The repository filter lives in the URL's `q` parameter.
let mockSearchParams = new URLSearchParams();
vi.mock('next/navigation', () => ({
  usePathname: () => '/admin/github-projects/templates/technote/projects',
  useSearchParams: () => mockSearchParams,
}));

// Import after mocking.
import {
  GafaelfawrError,
  mockGitHubProjects,
  mockGitHubProjectTemplates,
  useDeleteGitHubProject,
  useGitHubProjects,
  useGitHubProjectTemplate,
  useUpdateGitHubProject,
} from '@lsst-sqre/gafaelfawr-client';
import GitHubProjectTemplateProjectsPageClient from './GitHubProjectTemplateProjectsPageClient';

const REPERTOIRE_URL = 'https://example.org/.well-known/repertoire';
const PAGE_PATH = '/admin/github-projects/templates/technote/projects';

/** The mock template with this name. */
function mockTemplate(name: string): GitHubProjectTemplate {
  const found = mockGitHubProjectTemplates.find(
    (template) => template.name === name
  );
  if (!found) throw new Error(`No mock GitHub project template ${name}`);
  return found;
}

/** Enabled, with two projects provisioned from it. */
const technote = mockTemplate('technote');
/** Disabled, with no projects. */
const legacyDocs = mockTemplate('legacy-docs');

/** The projects Gafaelfawr returns for `?template=technote`. */
const technoteProjects = mockGitHubProjects.filter(
  (project) => project.template === 'technote'
);

/** Point the template query at a given outcome. */
function mockTemplateQuery(
  overrides: Partial<UseGitHubProjectTemplateReturn> = {}
) {
  const refetch = vi.fn();
  vi.mocked(useGitHubProjectTemplate).mockReturnValue({
    template: technote,
    isLoading: false,
    isPending: false,
    error: null,
    isNotFound: false,
    refetch,
    ...overrides,
  });
  return refetch;
}

/** Point the filtered projects query at a given outcome. */
function mockProjectsQuery(overrides: Partial<UseGitHubProjectsReturn> = {}) {
  const refetch = vi.fn();
  vi.mocked(useGitHubProjects).mockReturnValue({
    projects: technoteProjects,
    isLoading: false,
    isPending: false,
    error: null,
    isNotConfigured: false,
    refetch,
    invalidate: vi.fn(),
    ...overrides,
  });
  return refetch;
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

function renderPage(name = technote.name) {
  return render(
    <GitHubProjectTemplateProjectsPageClient templateName={name} />
  );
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

/** Open the row actions menu of `repository` and choose `item`. */
async function chooseAction(repository: string, item: string) {
  await userEvent.click(
    screen.getByRole('button', { name: `Actions for ${repository}` })
  );
  await userEvent.click(await screen.findByRole('menuitem', { name: item }));
}

/** The link back to the templates listing. */
function backLink() {
  return screen.getByRole('link', {
    name: /back to github project templates/i,
  });
}

describe('GitHubProjectTemplateProjectsPageClient', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParams = new URLSearchParams();
    window.history.replaceState(null, '', PAGE_PATH);
    mockTemplateQuery();
    mockProjectsQuery();
    mockMutations();
  });

  describe('listing', () => {
    test('asks Gafaelfawr for only the projects provisioned from the template', () => {
      renderPage();

      // The server filters, through Repertoire discovery.
      expect(useGitHubProjects).toHaveBeenCalledWith(
        { template: 'technote' },
        REPERTOIRE_URL
      );
      expect(useGitHubProjectTemplate).toHaveBeenCalledWith(
        'technote',
        REPERTOIRE_URL
      );
    });

    test('lists the projects provisioned from the template', () => {
      renderPage();

      expect(listedRepositories()).toEqual([
        'lsst-sqre/sqr-062',
        'lsst-sqre/sqr-120',
      ]);
      expect(screen.getByText('2 projects')).toBeInTheDocument();
    });

    test('names the template in the heading, linked to its page', () => {
      renderPage();

      const heading = screen.getByRole('heading', { level: 1 });
      expect(heading).toHaveTextContent('Projects provisioned from technote');
      expect(
        within(heading).getByRole('link', { name: 'technote' })
      ).toHaveAttribute('href', '/admin/github-projects/templates/technote');
    });

    test('offers a way back to the templates', () => {
      renderPage();

      expect(backLink()).toHaveAttribute(
        'href',
        '/admin/github-projects/templates'
      );
    });

    test('links to provisioning a project from the template', () => {
      renderPage();

      expect(
        screen.getByRole('link', { name: 'Provision a project' })
      ).toHaveAttribute('href', '/admin/github-projects/new?template=technote');
    });

    test('offers no provisioning from a disabled template, saying why', () => {
      mockTemplateQuery({ template: legacyDocs });
      mockProjectsQuery({ projects: [] });
      renderPage(legacyDocs.name);

      expect(
        screen.queryByRole('link', { name: 'Provision a project' })
      ).not.toBeInTheDocument();
      const button = screen.getByRole('button', {
        name: 'Provision a project',
      });
      expect(button).toBeDisabled();
      expect(button).toHaveAccessibleDescription(/enable the template/i);
    });

    test('shows an empty state, with the provisioning button, for a template without projects', () => {
      mockTemplateQuery({ template: mockTemplate('times-square') });
      mockProjectsQuery({ projects: [] });
      renderPage('times-square');

      expect(
        screen.getByText(
          'No projects have been provisioned from times-square yet.'
        )
      ).toBeInTheDocument();
      expect(
        screen.queryByText(/no github projects are registered/i)
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole('link', { name: 'Provision a project' })
      ).toHaveAttribute(
        'href',
        '/admin/github-projects/new?template=times-square'
      );
    });
  });

  describe('repository filter', () => {
    test('applies the filter from the q parameter', () => {
      mockSearchParams = new URLSearchParams({ q: '120' });
      renderPage();

      expect(
        screen.getByRole('searchbox', { name: /filter by repository/i })
      ).toHaveValue('120');
      expect(listedRepositories()).toEqual(['lsst-sqre/sqr-120']);
      expect(screen.getByText('Showing 1 of 2 projects')).toBeInTheDocument();
    });

    test('narrows the list as the admin types, and keeps the filter in q', async () => {
      const replaceState = vi.spyOn(window.history, 'replaceState');
      renderPage();

      await userEvent.type(
        screen.getByRole('searchbox', { name: /filter by repository/i }),
        '062'
      );

      expect(listedRepositories()).toEqual(['lsst-sqre/sqr-062']);
      expect(replaceState).toHaveBeenLastCalledWith(
        null,
        '',
        `${PAGE_PATH}?q=062`
      );
    });

    test('says no projects match a filter that rules them all out', () => {
      mockSearchParams = new URLSearchParams({ q: 'phalanx' });
      renderPage();

      expect(screen.getByText(/no projects match/i)).toBeInTheDocument();
    });
  });

  describe('row actions', () => {
    test('makes its row changes through Repertoire discovery', () => {
      renderPage();

      expect(useUpdateGitHubProject).toHaveBeenCalledWith(REPERTOIRE_URL);
      expect(useDeleteGitHubProject).toHaveBeenCalledWith(REPERTOIRE_URL);
    });

    test('disables a project once the admin confirms', async () => {
      const { updateGitHubProject } = mockMutations();
      renderPage();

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

    test('enables a disabled project without asking', async () => {
      const { updateGitHubProject } = mockMutations();
      const disabled: GitHubProject = {
        ...technoteProjects[0],
        enabled: false,
      };
      mockProjectsQuery({ projects: [disabled, technoteProjects[1]] });
      renderPage();

      await chooseAction('lsst-sqre/sqr-062', 'Enable');

      expect(updateGitHubProject).toHaveBeenCalledWith(1, { enabled: true });
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    test('deletes a project once the admin confirms', async () => {
      const { deleteGitHubProject } = mockMutations();
      renderPage();

      await chooseAction('lsst-sqre/sqr-062', 'Delete');
      expect(deleteGitHubProject).not.toHaveBeenCalled();
      await userEvent.click(
        await screen.findByRole('button', { name: 'Delete project' })
      );

      expect(deleteGitHubProject).toHaveBeenCalledWith(1);
      await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      );
    });
  });

  describe('states', () => {
    test('shows a loading state while the template loads', () => {
      mockTemplateQuery({
        template: undefined,
        isLoading: true,
        isPending: true,
      });
      renderPage();

      expect(screen.getByText(/loading/i)).toBeInTheDocument();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });

    test('shows a loading state while the projects load', () => {
      mockProjectsQuery({
        projects: undefined,
        isLoading: true,
        isPending: true,
      });
      renderPage();

      expect(screen.getByText(/loading/i)).toBeInTheDocument();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });

    test.each([
      ['the template', mockTemplateQuery, { template: undefined }],
      ['the projects', mockProjectsQuery, { projects: undefined }],
    ] as const)(
      'shows the loading state, not a failure or an empty list, while the first load of %s is paused offline',
      (_label, mockPaused, noData) => {
        mockPaused({ ...noData, isLoading: false, isPending: true });
        renderPage();

        expect(screen.getByText(/loading/i)).toBeInTheDocument();
        expect(screen.queryByRole('table')).not.toBeInTheDocument();
        expect(screen.queryByText(/failed to load/i)).not.toBeInTheDocument();
      }
    );

    test('waits for the projects before saying the template is not found', () => {
      // Without token exchange the template 404s too; the collection's answer
      // says why, so the page waits for it.
      mockTemplateQuery({
        template: undefined,
        isNotFound: true,
        error: new GafaelfawrError('Not Found', 404),
      });
      mockProjectsQuery({
        projects: undefined,
        isLoading: true,
        isPending: true,
      });
      renderPage();

      expect(screen.getByText(/loading/i)).toBeInTheDocument();
      expect(screen.queryByText(/template not found/i)).not.toBeInTheDocument();
    });

    test('renders a not-found note with a way back for an unknown template', () => {
      mockTemplateQuery({
        template: undefined,
        isNotFound: true,
        error: new GafaelfawrError(
          'GitHub project template sqr not found',
          404
        ),
      });
      // Gafaelfawr filters by any name, so an unknown one lists nothing.
      mockProjectsQuery({ projects: [] });
      renderPage('sqr');

      expect(screen.getByText(/template not found/i)).toBeInTheDocument();
      expect(screen.getByText(/no longer exists/i)).toBeInTheDocument();
      expect(backLink()).toHaveAttribute(
        'href',
        '/admin/github-projects/templates'
      );
      // Not an empty table, and nothing to provision from or retry.
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
      expect(
        screen.queryByRole('link', { name: 'Provision a project' })
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: /retry/i })
      ).not.toBeInTheDocument();
    });

    test('treats a name no template can have as not found, without asking', () => {
      renderPage('Not A Template');

      expect(useGitHubProjectTemplate).not.toHaveBeenCalled();
      expect(useGitHubProjects).not.toHaveBeenCalled();
      expect(screen.getByText(/template not found/i)).toBeInTheDocument();
      expect(backLink()).toHaveAttribute(
        'href',
        '/admin/github-projects/templates'
      );
    });

    test('explains a collection 404 as "token exchange is not enabled here"', () => {
      // Without token exchange, every GitHub route answers 404, the
      // template's included; the collection's 404 says why.
      mockProjectsQuery({
        projects: undefined,
        error: new GafaelfawrError('Not Found', 404),
        isNotConfigured: true,
      });
      mockTemplateQuery({
        template: undefined,
        isNotFound: true,
        error: new GafaelfawrError('Not Found', 404),
      });
      renderPage();

      expect(
        screen.getByText(
          /github actions token exchange is not enabled in this environment/i
        )
      ).toBeInTheDocument();
      expect(screen.queryByText(/template not found/i)).not.toBeInTheDocument();
      expect(
        screen.queryByRole('link', { name: 'Provision a project' })
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: /retry/i })
      ).not.toBeInTheDocument();
    });

    test('names the missing admin:token scope on a 403', () => {
      mockProjectsQuery({
        projects: undefined,
        error: new GafaelfawrError(
          'Token does not have required scope admin:token',
          403
        ),
      });
      mockTemplateQuery({
        template: undefined,
        error: new GafaelfawrError(
          'Token does not have required scope admin:token',
          403
        ),
      });
      renderPage();

      expect(screen.getByText('admin:token')).toBeInTheDocument();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: /retry/i })
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole('link', { name: 'Provision a project' })
      ).not.toBeInTheDocument();
    });

    test('offers a retry when the projects fail to load', async () => {
      const refetch = mockProjectsQuery({
        projects: undefined,
        error: new GafaelfawrError('Gafaelfawr is unavailable', 500),
      });
      renderPage();

      expect(
        screen.getByText(/failed to load the projects of this template/i)
      ).toBeInTheDocument();
      expect(screen.getByText('Gafaelfawr is unavailable')).toBeInTheDocument();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: /retry/i }));
      expect(refetch).toHaveBeenCalled();
    });

    test('shows the template as not found when a refetch answers 404', () => {
      // The template was loaded, and then deleted.
      mockTemplateQuery({
        isNotFound: true,
        error: new GafaelfawrError(
          'GitHub project template technote not found',
          404
        ),
      });
      renderPage();

      expect(screen.getByText(/template not found/i)).toBeInTheDocument();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });

    test('offers a retry when the template fails to load', async () => {
      const refetch = mockTemplateQuery({
        template: undefined,
        error: new TypeError('Failed to fetch'),
      });
      renderPage();

      expect(screen.getByText('Failed to fetch')).toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: /retry/i }));
      expect(refetch).toHaveBeenCalled();
    });
  });

  describe('a failed refetch over a loaded listing', () => {
    test.each([
      ['a server error', new GafaelfawrError('Bad Gateway', 502)],
      ['a 403', new GafaelfawrError('Permission denied', 403)],
      ['a network failure', new TypeError('Failed to fetch')],
    ])(
      'keeps the table when the projects refetch fails with %s, with a warning above it',
      async (_label, error) => {
        // TanStack Query keeps the loaded projects when the refetch fails.
        const projectsRefetch = mockProjectsQuery({ error });
        const templateRefetch = mockTemplateQuery();
        renderPage();

        const warning = screen.getByRole('alert');
        expect(warning).toHaveTextContent(
          /could not refresh the projects of this template/i
        );
        expect(warning).toHaveTextContent(error.message);
        expect(listedRepositories()).toHaveLength(technoteProjects.length);
        expect(
          warning.compareDocumentPosition(screen.getByRole('table')) &
            Node.DOCUMENT_POSITION_FOLLOWING
        ).toBeTruthy();
        // Not the full-page states for a listing that never loaded.
        expect(
          screen.queryByText(/failed to load the projects of this template/i)
        ).not.toBeInTheDocument();
        expect(screen.queryByText('admin:token')).not.toBeInTheDocument();
        expect(
          screen.getByRole('link', { name: 'Provision a project' })
        ).toBeInTheDocument();

        await userEvent.click(
          within(warning).getByRole('button', { name: 'Retry' })
        );
        expect(projectsRefetch).toHaveBeenCalledTimes(1);
        expect(templateRefetch).not.toHaveBeenCalled();
      }
    );

    test('keeps the table when the template refetch fails, retrying the template', async () => {
      const projectsRefetch = mockProjectsQuery();
      const templateRefetch = mockTemplateQuery({
        error: new GafaelfawrError('Bad Gateway', 502),
      });
      renderPage();

      const warning = screen.getByRole('alert');
      expect(warning).toHaveTextContent('Bad Gateway');
      expect(listedRepositories()).toHaveLength(technoteProjects.length);

      await userEvent.click(
        within(warning).getByRole('button', { name: 'Retry' })
      );
      expect(templateRefetch).toHaveBeenCalledTimes(1);
      expect(projectsRefetch).not.toHaveBeenCalled();
    });

    test('drops the warning once a later fetch succeeds', () => {
      mockProjectsQuery({ error: new GafaelfawrError('Bad Gateway', 502) });
      const { rerender } = renderPage();
      expect(screen.getByRole('alert')).toBeInTheDocument();

      mockProjectsQuery();
      rerender(
        <GitHubProjectTemplateProjectsPageClient templateName={technote.name} />
      );

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(listedRepositories()).toHaveLength(technoteProjects.length);
    });
  });
});
