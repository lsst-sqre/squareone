import type {
  GitHubProjectTemplate,
  GitHubProjectTemplateUpdate,
  LoginInfo,
} from '@lsst-sqre/gafaelfawr-client';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import GitHubProjectTemplateDetailPageClient from './GitHubProjectTemplateDetailPageClient';

// Only the hooks that reach the network are mocked; the error class and
// `toGafaelfawrErrorInfo` stay real so the page's status branching is
// exercised the same way it is in the app. The disable, enable and delete
// actions go through the real `useGitHubProjectTemplateActions` over these
// mocks.
vi.mock('@lsst-sqre/gafaelfawr-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@lsst-sqre/gafaelfawr-client')>()),
  useGitHubProjectTemplate: vi.fn(),
  useUpdateGitHubProjectTemplate: vi.fn(),
  useDeleteGitHubProjectTemplate: vi.fn(),
  useGitHubProjects: vi.fn(),
}));

vi.mock('../../../../../hooks/useLoginInfo', () => ({
  useLoginInfo: vi.fn(),
}));

vi.mock('../../../../../hooks/useRepertoireUrl', () => ({
  useRepertoireUrl: (): string | undefined => 'https://example.org/repertoire',
}));

const mockPush = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}));

// Import after mocking.
import {
  GafaelfawrError,
  mockGitHubProjects,
  mockGitHubProjectTemplates,
  useDeleteGitHubProjectTemplate,
  useGitHubProjects,
  useGitHubProjectTemplate,
  useUpdateGitHubProjectTemplate,
} from '@lsst-sqre/gafaelfawr-client';
import { useLoginInfo } from '../../../../../hooks/useLoginInfo';

/** The mock template with this name. */
function mockTemplate(name: string): GitHubProjectTemplate {
  const found = mockGitHubProjectTemplates.find(
    (template) => template.name === name
  );
  if (!found) throw new Error(`No mock GitHub project template ${name}`);
  return found;
}

/** Two owners, two projects provisioned from it, a repository pattern. */
const technote = mockTemplate('technote');
/** Disabled, with no projects. */
const legacyDocs = mockTemplate('legacy-docs');

const mockLoginInfo: LoginInfo = {
  csrf: 'csrf-token-123',
  username: 'vera',
  scopes: ['exec:admin', 'admin:token'],
  config: {
    scopes: [
      { name: 'admin:token', description: 'Administer tokens' },
      { name: 'exec:linkcheck', description: 'Check documentation links' },
      { name: 'user:token', description: 'Manage own tokens' },
      { name: 'write:docverse', description: 'Publish documentation' },
    ],
  },
};

const mockRefetch = vi.fn();

/**
 * Point the detail query at a given outcome.
 *
 * The result is derived from the name the hook is *called* with, the way the
 * real hook derives it from that name's cache entry, so a page that paused
 * its query by dropping the name would lose the template here, as it would
 * against TanStack Query.
 */
function mockQuery(
  template: GitHubProjectTemplate = technote,
  overrides: Partial<ReturnType<typeof useGitHubProjectTemplate>> = {}
) {
  vi.mocked(useGitHubProjectTemplate).mockImplementation((queriedName) => ({
    template: queriedName === template.name ? template : undefined,
    isLoading: false,
    isPending: false,
    error: null,
    isNotFound: false,
    refetch: mockRefetch,
    ...overrides,
  }));
}

/** Point the every-project listing, which the count comes from. */
function mockProjects(
  overrides: Partial<ReturnType<typeof useGitHubProjects>> = {}
) {
  vi.mocked(useGitHubProjects).mockReturnValue({
    projects: mockGitHubProjects,
    isLoading: false,
    isPending: false,
    error: null,
    isNotConfigured: false,
    refetch: vi.fn(),
    invalidate: vi.fn(),
    ...overrides,
  });
}

/** Point the update mutation at a given outcome and return its spy. */
function mockUpdate(
  impl: (
    name: string,
    patch: GitHubProjectTemplateUpdate
  ) => Promise<GitHubProjectTemplate> = async (name, patch) =>
    ({
      ...mockTemplate(name),
      ...patch,
      owners: mockTemplate(name).owners,
    }) as GitHubProjectTemplate
) {
  const updateGitHubProjectTemplate = vi.fn(impl);
  vi.mocked(useUpdateGitHubProjectTemplate).mockReturnValue({
    updateGitHubProjectTemplate,
    isUpdating: false,
    error: null,
    reset: vi.fn(),
  });
  return updateGitHubProjectTemplate;
}

/** Point the delete mutation at a given outcome and return its spy. */
function mockDelete(impl: () => Promise<void> = async () => undefined) {
  const deleteGitHubProjectTemplate = vi.fn(impl);
  vi.mocked(useDeleteGitHubProjectTemplate).mockReturnValue({
    deleteGitHubProjectTemplate,
    isDeleting: false,
    error: null,
    reset: vi.fn(),
  });
  return deleteGitHubProjectTemplate;
}

function mockLogin() {
  vi.mocked(useLoginInfo).mockReturnValue({
    loginInfo: mockLoginInfo,
    query: null,
    csrfToken: mockLoginInfo.csrf,
    isLoading: false,
    isPending: false,
    error: null,
    refetch: vi.fn(),
  });
}

/** The template name the detail query was last asked for. */
function lastQueriedName() {
  return vi.mocked(useGitHubProjectTemplate).mock.lastCall?.[0];
}

/** Whether the detail query was last asked to fetch. */
function lastQueryEnabled() {
  return vi.mocked(useGitHubProjectTemplate).mock.lastCall?.[2]?.enabled;
}

function renderPage(name = technote.name) {
  return render(<GitHubProjectTemplateDetailPageClient templateName={name} />);
}

function field(name: RegExp) {
  return screen.getByRole('textbox', { name });
}

/** The value the metadata list gives for `key`. */
function metadataValue(key: string): HTMLElement {
  const term = screen
    .getAllByRole('term')
    .find((candidate) => candidate.textContent === key);
  const value = term?.nextElementSibling;
  if (!(value instanceof HTMLElement)) throw new Error(`No metadata ${key}`);
  return value;
}

async function save() {
  await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
}

describe('GitHubProjectTemplateDetailPageClient', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockQuery();
    mockProjects();
    mockUpdate();
    mockDelete();
    mockLogin();
  });

  describe('loading', () => {
    test('shows a loading state while the template loads', () => {
      mockQuery(technote, {
        template: undefined,
        isLoading: true,
        isPending: true,
      });
      renderPage();

      expect(
        screen.getByText(/loading github project template/i)
      ).toBeInTheDocument();
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    });

    test('shows the loading state, not a failure, while the first load is paused offline', () => {
      mockQuery(technote, {
        template: undefined,
        isLoading: false,
        isPending: true,
      });
      renderPage();

      expect(
        screen.getByText(/loading github project template/i)
      ).toBeInTheDocument();
      expect(
        screen.queryByText(/failed to load this github project template/i)
      ).not.toBeInTheDocument();
    });

    test('names the template and shows its metadata', () => {
      renderPage();

      expect(
        screen.getByRole('heading', { level: 1, name: 'technote' })
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          'Documentation builds for technotes created by Templatebot'
        )
      ).toBeInTheDocument();
      expect(metadataValue('Name')).toHaveTextContent('technote');
      expect(metadataValue('Status')).toHaveTextContent('Enabled');
      expect(metadataValue('Created')).toHaveTextContent(
        '2026-09-01 15:00 UTC'
      );
      expect(metadataValue('Created by')).toHaveTextContent('rubin');
      expect(metadataValue('Modified')).toHaveTextContent(
        '2026-09-01 15:00 UTC'
      );
      expect(metadataValue('Modified by')).toHaveTextContent('rubin');
    });

    test('lists the owners with the ids Gafaelfawr pinned', () => {
      renderPage();

      const owners = within(metadataValue('Owners')).getAllByRole('listitem');
      expect(owners.map((owner) => owner.textContent)).toEqual([
        'lsst-sqre (ID 21232254)',
        'lsst-dm (ID 3029853)',
      ]);
      expect(
        within(owners[0]).getByRole('link', { name: 'lsst-sqre' })
      ).toHaveAttribute('href', 'https://github.com/lsst-sqre');
    });

    test('counts the projects provisioned from it', () => {
      renderPage();

      expect(metadataValue('Projects')).toHaveTextContent('2 projects');
    });

    test('links the count to the projects provisioned from it', () => {
      renderPage();

      expect(
        within(metadataValue('Projects')).getByRole('link', {
          name: '2 projects',
        })
      ).toHaveAttribute(
        'href',
        '/admin/github-projects/templates/technote/projects'
      );
    });

    test('counts none for a template without projects', () => {
      mockQuery(legacyDocs);
      renderPage('legacy-docs');

      expect(metadataValue('Projects')).toHaveTextContent('No projects');
    });

    test('leaves the count blank when the projects cannot be loaded', () => {
      mockProjects({
        projects: undefined,
        error: new GafaelfawrError('Unavailable', 503),
      });
      renderPage();

      expect(metadataValue('Projects')).toHaveTextContent('—');
      expect(
        within(metadataValue('Projects')).queryByRole('link')
      ).not.toBeInTheDocument();
      // The template itself still shows.
      expect(metadataValue('Status')).toHaveTextContent('Enabled');
    });

    test('shows a disabled template as disabled', () => {
      mockQuery(legacyDocs);
      renderPage('legacy-docs');

      expect(metadataValue('Status')).toHaveTextContent('Disabled');
    });

    test('offers a way back to the templates', () => {
      renderPage();

      expect(
        screen.getByRole('link', { name: /back to github project templates/i })
      ).toHaveAttribute('href', '/admin/github-projects/templates');
    });
  });

  describe('provisioning', () => {
    test('links to registering a project from the template', () => {
      renderPage();

      expect(
        screen.getByRole('link', { name: 'Provision a project' })
      ).toHaveAttribute('href', '/admin/github-projects/new?template=technote');
    });

    test('offers no provisioning from a disabled template, saying why', () => {
      mockQuery(legacyDocs);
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
  });

  describe('load failures', () => {
    test('treats a name no template can have as not found, without asking', () => {
      // Without a name the query never runs, so it stays pending.
      mockQuery(technote, { isPending: true });
      renderPage('Not A Template');

      expect(lastQueriedName()).toBeUndefined();
      expect(screen.getByText(/template not found/i)).toBeInTheDocument();
      expect(
        screen.queryByText(/loading github project template/i)
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole('link', { name: /back to github project templates/i })
      ).toHaveAttribute('href', '/admin/github-projects/templates');
    });

    test('renders a not-found note with a way back for an unknown name', () => {
      mockQuery(technote, {
        template: undefined,
        isNotFound: true,
        error: new GafaelfawrError(
          'GitHub project template sqr not found',
          404
        ),
      });
      renderPage('sqr');

      expect(screen.getByText(/template not found/i)).toBeInTheDocument();
      expect(screen.getByText(/no longer exists/i)).toBeInTheDocument();
      expect(
        screen.getByRole('link', { name: /back to github project templates/i })
      ).toHaveAttribute('href', '/admin/github-projects/templates');
      expect(
        screen.queryByRole('button', { name: /retry/i })
      ).not.toBeInTheDocument();
    });

    test('names the missing scope when the load 403s', () => {
      mockQuery(technote, {
        template: undefined,
        error: new GafaelfawrError('Permission denied', 403),
      });
      renderPage();

      expect(screen.getByText('admin:token')).toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: /retry/i })
      ).not.toBeInTheDocument();
    });

    test('offers a retry for a load failure that might succeed later', async () => {
      mockQuery(technote, {
        template: undefined,
        error: new TypeError('Failed to fetch'),
      });
      renderPage();

      expect(screen.getByText(/failed to fetch/i)).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: /retry/i }));

      expect(mockRefetch).toHaveBeenCalled();
    });
  });

  describe('refetch failures over a loaded template', () => {
    test.each([
      ['a server error', new GafaelfawrError('Bad Gateway', 502)],
      ['a network failure', new TypeError('Failed to fetch')],
    ])(
      'keeps the edit form and its typed value when a refetch fails with %s',
      async (_label, error) => {
        const { rerender } = renderPage();
        await userEvent.clear(field(/^repository pattern/i));
        await userEvent.type(field(/^repository pattern/i), '^sqr-');

        // TanStack Query keeps the loaded template when the refetch fails.
        mockQuery(technote, { error });
        rerender(
          <GitHubProjectTemplateDetailPageClient templateName={technote.name} />
        );

        const warning = screen.getByRole('alert');
        expect(warning).toHaveTextContent(
          /could not refresh this github project template/i
        );
        expect(warning).toHaveTextContent(error.message);
        expect(
          screen.getByRole('heading', { level: 1, name: 'technote' })
        ).toBeInTheDocument();
        expect(field(/^repository pattern/i)).toHaveValue('^sqr-');
        expect(
          screen.queryByText(/failed to load this github project template/i)
        ).not.toBeInTheDocument();

        await userEvent.click(
          within(warning).getByRole('button', { name: 'Retry' })
        );
        expect(mockRefetch).toHaveBeenCalledTimes(1);
      }
    );

    test('keeps the page, not the scope note, when a refetch is refused', () => {
      mockQuery(technote, {
        error: new GafaelfawrError('Permission denied', 403),
      });
      renderPage();

      expect(screen.getByRole('alert')).toHaveTextContent('Permission denied');
      expect(
        screen.getByRole('button', { name: 'Save changes' })
      ).toBeInTheDocument();
    });

    test('drops the warning once a later fetch succeeds', () => {
      mockQuery(technote, { error: new GafaelfawrError('Bad Gateway', 502) });
      const { rerender } = renderPage();
      expect(screen.getByRole('alert')).toBeInTheDocument();

      mockQuery(technote);
      rerender(
        <GitHubProjectTemplateDetailPageClient templateName={technote.name} />
      );

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(
        screen.getByRole('heading', { level: 1, name: 'technote' })
      ).toBeInTheDocument();
    });

    test('shows the template as not found when a refetch answers 404', () => {
      mockQuery(technote, {
        isNotFound: true,
        error: new GafaelfawrError(
          'GitHub project template technote not found',
          404
        ),
      });
      renderPage();

      expect(screen.getByText(/template not found/i)).toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: 'Save changes' })
      ).not.toBeInTheDocument();
    });
  });

  describe('editing', () => {
    test('seeds the edit form with the template’s values', () => {
      renderPage();

      expect(field(/^name/i)).toHaveValue('technote');
      expect(field(/^owners/i)).toHaveValue('lsst-sqre\nlsst-dm');
      expect(field(/^repository pattern/i)).toHaveValue('^[a-z]+-[0-9]{3,}$');
      expect(field(/^workflow/i)).toHaveValue(
        'lsst-sqre/rubin-sphinx-technote-workflows/.github/workflows/ci.yaml'
      );
      expect(
        screen.getByRole('checkbox', { name: /write:docverse/ })
      ).toBeChecked();
      expect(
        screen.getByRole('combobox', { name: /maximum lifetime/i })
      ).toHaveTextContent('1 hour');
    });

    test('does not let the name be changed', () => {
      renderPage();

      expect(field(/^name/i)).toHaveAttribute('readonly');
    });

    test('says that edits apply only to projects provisioned afterwards', () => {
      renderPage();

      expect(
        screen.getByText(/apply only to projects provisioned .* afterwards/i)
      ).toBeInTheDocument();
    });

    test('also offers a scope the template carries that is not configured', () => {
      mockQuery({ ...technote, scopes: ['write:docverse', 'read:legacy'] });
      renderPage();

      expect(
        screen.getByRole('checkbox', { name: /read:legacy/ })
      ).toBeChecked();
    });

    test('saves only the changed scopes', async () => {
      const updateGitHubProjectTemplate = mockUpdate();
      renderPage();

      await userEvent.click(
        screen.getByRole('checkbox', { name: /exec:linkcheck/ })
      );
      await save();

      await waitFor(() =>
        expect(updateGitHubProjectTemplate).toHaveBeenCalled()
      );
      expect(updateGitHubProjectTemplate).toHaveBeenCalledTimes(1);
      expect(updateGitHubProjectTemplate).toHaveBeenCalledWith('technote', {
        scopes: ['write:docverse'],
      });
      expect(await screen.findByText(/changes saved/i)).toBeInTheDocument();
    });

    test('sends nothing when nothing changed', async () => {
      const updateGitHubProjectTemplate = mockUpdate();
      renderPage();

      await save();

      expect(
        await screen.findByText(/no changes to save/i)
      ).toBeInTheDocument();
      expect(updateGitHubProjectTemplate).not.toHaveBeenCalled();
    });

    test('diffs the next save against the saved template', async () => {
      const updateGitHubProjectTemplate = mockUpdate(async () => ({
        ...technote,
        repository_pattern: null,
      }));
      renderPage();

      await userEvent.clear(field(/^repository pattern/i));
      await save();
      await screen.findByText(/changes saved/i);
      expect(updateGitHubProjectTemplate).toHaveBeenCalledWith('technote', {
        repository_pattern: null,
      });
      await save();

      expect(
        await screen.findByText(/no changes to save/i)
      ).toBeInTheDocument();
      expect(updateGitHubProjectTemplate).toHaveBeenCalledTimes(1);
    });

    test('shows a refused save on the field it names, keeping the input', async () => {
      mockUpdate(async () => {
        throw new GafaelfawrError(
          'GitHub owner no-such-owner not found',
          422,
          undefined,
          { errorType: 'unknown_owner', loc: ['body', 'owners'] }
        );
      });
      renderPage();

      await userEvent.type(field(/^owners/i), '\nno-such-owner');
      await save();

      expect(
        await screen.findByText(/github owner no-such-owner not found/i)
      ).toBeInTheDocument();
      expect(field(/^owners/i)).toHaveAccessibleDescription(
        expect.stringContaining('no-such-owner not found')
      );
      expect(field(/^owners/i)).toHaveValue(
        'lsst-sqre\nlsst-dm\nno-such-owner'
      );
    });

    test('says a save failed because the template is gone', async () => {
      mockUpdate(async () => {
        throw new GafaelfawrError(
          'GitHub project template technote not found',
          404
        );
      });
      renderPage();

      await userEvent.clear(field(/^workflow/i));
      await save();

      expect(
        await screen.findByText('Failed to save the template.')
      ).toBeInTheDocument();
      expect(screen.getByText(/no longer exists/i)).toBeInTheDocument();
    });
  });

  describe('disabling and enabling', () => {
    test('disables the template at once, without asking', async () => {
      const updateGitHubProjectTemplate = mockUpdate();
      renderPage();

      await userEvent.click(
        screen.getByRole('button', { name: 'Disable template' })
      );

      await waitFor(() =>
        expect(updateGitHubProjectTemplate).toHaveBeenCalledWith('technote', {
          enabled: false,
        })
      );
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    test('says disabling only stops new provisioning', () => {
      renderPage();

      expect(
        screen.getByText(/stops new projects from being provisioned/i)
      ).toBeInTheDocument();
    });

    test('enables a disabled template at once', async () => {
      mockQuery(legacyDocs);
      const updateGitHubProjectTemplate = mockUpdate();
      renderPage('legacy-docs');

      expect(
        screen.queryByRole('button', { name: 'Disable template' })
      ).not.toBeInTheDocument();
      await userEvent.click(
        screen.getByRole('button', { name: 'Enable template' })
      );

      await waitFor(() =>
        expect(updateGitHubProjectTemplate).toHaveBeenCalledWith(
          'legacy-docs',
          { enabled: true }
        )
      );
    });

    test('shows a failed disable inline', async () => {
      mockUpdate(async () => {
        throw new GafaelfawrError('Gafaelfawr is unavailable', 503);
      });
      renderPage();

      await userEvent.click(
        screen.getByRole('button', { name: 'Disable template' })
      );

      expect(await screen.findByRole('alert')).toHaveTextContent(
        /could not disable the template.*gafaelfawr is unavailable/i
      );
    });
  });

  describe('deleting', () => {
    async function confirmDelete() {
      await userEvent.click(
        screen.getByRole('button', { name: 'Delete template' })
      );
      const dialog = await screen.findByRole('dialog');
      await userEvent.click(
        within(dialog).getByRole('button', { name: 'Delete template' })
      );
      return dialog;
    }

    test('deletes the template once confirmed and returns to the listing', async () => {
      mockQuery(legacyDocs);
      const deleteGitHubProjectTemplate = mockDelete();
      renderPage('legacy-docs');

      await userEvent.click(
        screen.getByRole('button', { name: 'Delete template' })
      );
      const dialog = await screen.findByRole('dialog');
      expect(dialog).toHaveAccessibleDescription(/legacy-docs/);
      await userEvent.click(
        within(dialog).getByRole('button', { name: 'Delete template' })
      );

      await waitFor(() =>
        expect(deleteGitHubProjectTemplate).toHaveBeenCalledWith('legacy-docs')
      );
      await waitFor(() =>
        expect(mockPush).toHaveBeenCalledWith(
          '/admin/github-projects/templates'
        )
      );
      expect(lastQueryEnabled()).toBe(false);
      expect(
        screen.getByText(/returning to the github project templates/i)
      ).toBeInTheDocument();
    });

    test('pauses the template query while a delete is in flight, without losing the template', async () => {
      let finishDelete: () => void = () => {};
      mockDelete(
        () =>
          new Promise<void>((resolve) => {
            finishDelete = resolve;
          })
      );
      renderPage();

      const dialog = await confirmDelete();

      await waitFor(() => expect(lastQueryEnabled()).toBe(false));
      expect(lastQueriedName()).toBe('technote');
      expect(within(dialog).getByText(/technote/)).toBeVisible();

      finishDelete();
      await waitFor(() =>
        expect(mockPush).toHaveBeenCalledWith(
          '/admin/github-projects/templates'
        )
      );
    });

    test('shows the conflict for a template with projects, advising to disable it', async () => {
      mockDelete(async () => {
        throw new GafaelfawrError(
          'GitHub project template technote is used by 2 projects and cannot be deleted, disable it instead',
          409,
          undefined,
          { errorType: 'template_in_use', loc: ['path', 'name'] }
        );
      });
      renderPage();

      const dialog = await confirmDelete();

      const alert = await within(dialog).findByRole('alert');
      expect(alert).toHaveTextContent(/used by 2 projects/);
      expect(alert).toHaveTextContent(/to retire the template, disable it/i);
      expect(mockPush).not.toHaveBeenCalled();
      expect(lastQueryEnabled()).toBe(true);
    });

    test('cancelling the delete confirmation returns focus to its button', async () => {
      const deleteGitHubProjectTemplate = mockDelete();
      renderPage();

      await userEvent.click(
        screen.getByRole('button', { name: 'Delete template' })
      );
      const dialog = await screen.findByRole('dialog');
      await userEvent.click(
        within(dialog).getByRole('button', { name: /cancel/i })
      );

      await waitFor(() =>
        expect(
          screen.getByRole('button', { name: 'Delete template' })
        ).toHaveFocus()
      );
      expect(deleteGitHubProjectTemplate).not.toHaveBeenCalled();
    });
  });
});
