import type {
  GitHubProject,
  GitHubProjectUpdate,
  LoginInfo,
} from '@lsst-sqre/gafaelfawr-client';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import GitHubProjectDetailPageClient from './GitHubProjectDetailPageClient';

// Only the hooks that reach the network are mocked; the error class and
// `toGafaelfawrErrorInfo` stay real so the page's status branching is
// exercised the same way it is in the app. The disable, enable and delete
// actions go through the real `useGitHubProjectActions` over these mocks.
vi.mock('@lsst-sqre/gafaelfawr-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@lsst-sqre/gafaelfawr-client')>()),
  useGitHubProject: vi.fn(),
  useUpdateGitHubProject: vi.fn(),
  useDeleteGitHubProject: vi.fn(),
}));

vi.mock('../../../../hooks/useLoginInfo', () => ({
  useLoginInfo: vi.fn(),
}));

vi.mock('../../../../hooks/useRepertoireUrl', () => ({
  useRepertoireUrl: (): string | undefined => 'https://example.org/repertoire',
}));

// The page reads only the site's base URL, for the workflow snippet.
vi.mock('../../../../hooks/useStaticConfig', () => ({
  useStaticConfig: () => ({ baseUrl: 'https://data-dev.lsst.cloud' }),
}));

const mockPush = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}));

// Import after mocking.
import {
  GafaelfawrError,
  mockGitHubProjects,
  useDeleteGitHubProject,
  useGitHubProject,
  useUpdateGitHubProject,
} from '@lsst-sqre/gafaelfawr-client';
import { useLoginInfo } from '../../../../hooks/useLoginInfo';

/** The mock project with this id. */
function mockProject(id: number): GitHubProject {
  const found = mockGitHubProjects.find((project) => project.id === id);
  if (!found) throw new Error(`No mock GitHub project ${id}`);
  return found;
}

/** Hand-registered, with a ref, identity fields and a 30-minute lifetime. */
const phalanx = mockProject(3);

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
 * The result is derived from the id the hook is *called* with, the way the
 * real hook derives it from that id's cache entry, so a page that paused its
 * query by dropping the id would lose the project here, as it would against
 * TanStack Query.
 */
function mockQuery(
  project: GitHubProject = phalanx,
  overrides: Partial<ReturnType<typeof useGitHubProject>> = {}
) {
  vi.mocked(useGitHubProject).mockImplementation((queriedId) => ({
    project: queriedId === project.id ? project : undefined,
    isLoading: false,
    isPending: false,
    error: null,
    isNotFound: false,
    refetch: mockRefetch,
    ...overrides,
  }));
}

/** Point the update mutation at a given outcome and return its spy. */
function mockUpdate(
  impl: (
    projectId: number,
    patch: GitHubProjectUpdate
  ) => Promise<GitHubProject> = async (_projectId, patch) =>
    ({ ...phalanx, ...patch }) as GitHubProject
) {
  const updateGitHubProject = vi.fn(impl);
  vi.mocked(useUpdateGitHubProject).mockReturnValue({
    updateGitHubProject,
    isUpdating: false,
    error: null,
    reset: vi.fn(),
  });
  return updateGitHubProject;
}

/** Point the delete mutation at a given outcome and return its spy. */
function mockDelete(impl: () => Promise<void> = async () => undefined) {
  const deleteGitHubProject = vi.fn(impl);
  vi.mocked(useDeleteGitHubProject).mockReturnValue({
    deleteGitHubProject,
    isDeleting: false,
    error: null,
    reset: vi.fn(),
  });
  return deleteGitHubProject;
}

function mockLogin(overrides: Partial<ReturnType<typeof useLoginInfo>> = {}) {
  vi.mocked(useLoginInfo).mockReturnValue({
    loginInfo: mockLoginInfo,
    query: null,
    csrfToken: mockLoginInfo.csrf,
    isLoading: false,
    isPending: false,
    error: null,
    refetch: vi.fn(),
    ...overrides,
  });
}

/** The project id the detail query was last asked for. */
function lastQueriedId() {
  return vi.mocked(useGitHubProject).mock.lastCall?.[0];
}

/** Whether the detail query was last asked to fetch. */
function lastQueryEnabled() {
  return vi.mocked(useGitHubProject).mock.lastCall?.[2]?.enabled;
}

function renderPage(
  projectId = String(phalanx.id),
  { alreadyProvisioned = false }: { alreadyProvisioned?: boolean } = {}
) {
  return render(
    <GitHubProjectDetailPageClient
      projectId={projectId}
      alreadyProvisioned={alreadyProvisioned}
    />
  );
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

describe('GitHubProjectDetailPageClient', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockQuery();
    mockUpdate();
    mockDelete();
    mockLogin();
  });

  describe('loading', () => {
    test('shows a loading state while the project loads', () => {
      mockQuery(phalanx, {
        project: undefined,
        isLoading: true,
        isPending: true,
      });
      renderPage();

      expect(screen.getByText(/loading github project/i)).toBeInTheDocument();
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    });

    test('shows the loading state, not a failure, while the first load is paused offline', () => {
      mockQuery(phalanx, {
        project: undefined,
        isLoading: false,
        isPending: true,
      });
      renderPage();

      expect(screen.getByText(/loading github project/i)).toBeInTheDocument();
      expect(
        screen.queryByText(/failed to load this github project/i)
      ).not.toBeInTheDocument();
    });

    test('names the repository and shows its metadata', () => {
      renderPage();

      expect(
        screen.getByRole('heading', { level: 1, name: 'lsst-sqre/phalanx' })
      ).toBeInTheDocument();
      expect(metadataValue('Project ID')).toHaveTextContent('3');
      expect(
        within(metadataValue('Repository')).getByRole('link', {
          name: 'lsst-sqre/phalanx',
        })
      ).toHaveAttribute('href', 'https://github.com/lsst-sqre/phalanx');
      expect(metadataValue('Bot username')).toHaveTextContent(
        'bot-gh-lsst-sqre-phalanx'
      );
      expect(metadataValue('Repository ID')).toHaveTextContent('512000003');
      expect(metadataValue('Owner ID')).toHaveTextContent('21232254');
      expect(metadataValue('Template')).toHaveTextContent('Created directly');
      expect(metadataValue('Status')).toHaveTextContent('Enabled');
      expect(metadataValue('Requested by')).toHaveTextContent('—');
      expect(metadataValue('Created')).toHaveTextContent(
        '2026-09-18 16:45 UTC'
      );
      expect(metadataValue('Created by')).toHaveTextContent('rubin');
      expect(metadataValue('Modified')).toHaveTextContent(
        '2026-10-01 10:15 UTC'
      );
      expect(metadataValue('Modified by')).toHaveTextContent('vera');
    });

    test('links the template a project was provisioned from', () => {
      mockQuery(mockProject(1));
      renderPage('1');

      expect(
        within(metadataValue('Template')).getByRole('link', {
          name: 'technote',
        })
      ).toHaveAttribute('href', '/admin/github-projects/templates/technote');
      expect(metadataValue('Requested by')).toHaveTextContent(
        'slack:U024BE7LH'
      );
    });

    test('says when provisioning found the project already there', () => {
      mockQuery(mockProject(1));
      renderPage('1', { alreadyProvisioned: true });

      expect(
        screen.getByText(
          /had already been provisioned from the technote template/i
        )
      ).toBeInTheDocument();
    });

    test('says nothing of provisioning otherwise', () => {
      mockQuery(mockProject(1));
      renderPage('1');

      expect(
        screen.queryByText(/had already been provisioned/i)
      ).not.toBeInTheDocument();
    });

    test('shows a disabled project as disabled', () => {
      mockQuery(mockProject(4));
      renderPage('4');

      expect(metadataValue('Status')).toHaveTextContent('Disabled');
    });

    test('offers a way back to the listing', () => {
      renderPage();

      expect(
        screen.getByRole('link', { name: /back to github projects/i })
      ).toHaveAttribute('href', '/admin/github-projects');
    });
  });

  describe('workflow snippet', () => {
    test("shows the project's token step for this site's base URL", () => {
      renderPage();

      const snippet = screen.getByRole('region', { name: 'Workflow snippet' });
      const code = within(snippet)
        .getByRole('group', {
          name: 'Workflow snippet for lsst-sqre/phalanx',
        })
        .querySelector('code');
      expect(code).toHaveTextContent('base-url: https://data-dev.lsst.cloud');
      expect(code).toHaveTextContent('scopes: exec:linkcheck');
    });

    test('sits between the metadata and the edit form', () => {
      renderPage();

      const snippet = screen.getByRole('region', { name: 'Workflow snippet' });
      const editSection = screen.getByRole('region', { name: 'Edit project' });
      expect(
        metadataValue('Project ID').compareDocumentPosition(snippet) &
          Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();
      expect(
        snippet.compareDocumentPosition(editSection) &
          Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();
    });
  });

  describe('load failures', () => {
    test('treats an id that is not a positive integer as not found, without asking', () => {
      // Without an id the query never runs, so it stays pending.
      mockQuery(phalanx, { isPending: true });
      renderPage('new-project');

      expect(lastQueriedId()).toBeUndefined();
      expect(screen.getByText(/project not found/i)).toBeInTheDocument();
      expect(
        screen.queryByText(/loading github project/i)
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole('link', { name: /back to github projects/i })
      ).toHaveAttribute('href', '/admin/github-projects');
    });

    test('renders a not-found note with a way back for an unknown id', () => {
      mockQuery(phalanx, {
        project: undefined,
        isNotFound: true,
        error: new GafaelfawrError('GitHub project 99 not found', 404),
      });
      renderPage('99');

      expect(screen.getByText(/project not found/i)).toBeInTheDocument();
      expect(screen.getByText(/no longer exists/i)).toBeInTheDocument();
      expect(
        screen.getByRole('link', { name: /back to github projects/i })
      ).toHaveAttribute('href', '/admin/github-projects');
      expect(
        screen.queryByRole('button', { name: /retry/i })
      ).not.toBeInTheDocument();
    });

    test('names the missing scope when the load 403s', () => {
      mockQuery(phalanx, {
        project: undefined,
        error: new GafaelfawrError('Permission denied', 403),
      });
      renderPage();

      expect(screen.getByText('admin:token')).toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: /retry/i })
      ).not.toBeInTheDocument();
    });

    test('offers a retry for a load failure that might succeed later', async () => {
      mockQuery(phalanx, {
        project: undefined,
        error: new TypeError('Failed to fetch'),
      });
      renderPage();

      expect(screen.getByText(/failed to fetch/i)).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: /retry/i }));

      expect(mockRefetch).toHaveBeenCalled();
    });
  });

  describe('editing', () => {
    test('seeds the edit form with the project’s values', () => {
      renderPage();

      expect(field(/^repository/i)).toHaveValue('lsst-sqre/phalanx');
      expect(field(/^bot username/i)).toHaveValue('bot-gh-lsst-sqre-phalanx');
      expect(field(/^workflow/i)).toHaveValue(
        '.github/workflows/linkcheck.yaml'
      );
      expect(field(/^ref/i)).toHaveValue('refs/heads/main');
      expect(
        screen.getByRole('checkbox', { name: /exec:linkcheck/ })
      ).toBeChecked();
      expect(
        screen.getByRole('checkbox', { name: /write:docverse/ })
      ).not.toBeChecked();
      expect(
        screen.getByRole('combobox', { name: /maximum lifetime/i })
      ).toHaveTextContent('30 minutes');
    });

    test('says that edits do not affect tokens already minted', () => {
      renderPage();

      expect(
        screen.getByText(/tokens already minted .* are not affected/i)
      ).toBeInTheDocument();
    });

    test('also offers a scope the project carries that is not configured', () => {
      mockQuery({ ...phalanx, scopes: ['exec:linkcheck', 'read:legacy'] });
      renderPage();

      expect(
        screen.getByRole('checkbox', { name: /read:legacy/ })
      ).toBeChecked();
    });

    test('saves only the changed fields, clearing an emptied one with null', async () => {
      const updateGitHubProject = mockUpdate();
      renderPage();

      await userEvent.click(
        screen.getByRole('checkbox', { name: /write:docverse/ })
      );
      await userEvent.clear(field(/^ref/i));
      await save();

      await waitFor(() => expect(updateGitHubProject).toHaveBeenCalled());
      expect(updateGitHubProject).toHaveBeenCalledTimes(1);
      expect(updateGitHubProject).toHaveBeenCalledWith(3, {
        scopes: ['exec:linkcheck', 'write:docverse'],
        ref: null,
      });
      expect(await screen.findByText(/changes saved/i)).toBeInTheDocument();
    });

    test('sends nothing when nothing changed', async () => {
      const updateGitHubProject = mockUpdate();
      renderPage();

      await save();

      expect(
        await screen.findByText(/no changes to save/i)
      ).toBeInTheDocument();
      expect(updateGitHubProject).not.toHaveBeenCalled();
    });

    test('reseeds the form from the saved project', async () => {
      // Clearing the bot username asks Gafaelfawr to derive it again, and the
      // form then shows the name it derived.
      mockUpdate(async () => ({
        ...phalanx,
        username: 'bot-gh-lsst-sqre-phalanx-2',
      }));
      renderPage();

      await userEvent.clear(field(/^bot username/i));
      await save();

      await waitFor(() =>
        expect(field(/^bot username/i)).toHaveValue(
          'bot-gh-lsst-sqre-phalanx-2'
        )
      );
    });

    test('diffs the next save against the saved project', async () => {
      const updateGitHubProject = mockUpdate(async () => ({
        ...phalanx,
        ref: null,
      }));
      renderPage();

      await userEvent.clear(field(/^ref/i));
      await save();
      await screen.findByText(/changes saved/i);
      await save();

      expect(
        await screen.findByText(/no changes to save/i)
      ).toBeInTheDocument();
      expect(updateGitHubProject).toHaveBeenCalledTimes(1);
    });

    test('shows a refused save on the field it names, keeping the input', async () => {
      mockUpdate(async () => {
        throw new GafaelfawrError(
          'Constraints overlap GitHub project 2 for lsst-sqre/phalanx',
          409,
          undefined,
          { errorType: 'github_project_overlap', loc: ['body', 'repository'] }
        );
      });
      renderPage();

      await userEvent.clear(field(/^workflow/i));
      await save();

      expect(
        await screen.findByText(/constraints overlap github project 2/i)
      ).toBeInTheDocument();
      expect(field(/^repository/i)).toHaveAccessibleDescription(
        expect.stringContaining('Constraints overlap')
      );
      expect(field(/^workflow/i)).toHaveValue('');
      expect(screen.queryByText(/changes saved/i)).not.toBeInTheDocument();
    });

    test('says a save failed because the project is gone', async () => {
      mockUpdate(async () => {
        throw new GafaelfawrError('GitHub project 3 not found', 404);
      });
      renderPage();

      await userEvent.clear(field(/^workflow/i));
      await save();

      expect(
        await screen.findByText('Failed to save the project.')
      ).toBeInTheDocument();
      expect(screen.getByText(/no longer exists/i)).toBeInTheDocument();
    });
  });

  describe('disabling and enabling', () => {
    test('disables the project once confirmed, saying its tokens are revoked', async () => {
      const updateGitHubProject = mockUpdate();
      renderPage();

      await userEvent.click(
        screen.getByRole('button', { name: 'Disable project' })
      );
      const dialog = await screen.findByRole('dialog');
      expect(dialog).toHaveAccessibleDescription(
        /outstanding tokens are revoked/i
      );
      await userEvent.click(
        within(dialog).getByRole('button', { name: 'Disable project' })
      );

      await waitFor(() =>
        expect(updateGitHubProject).toHaveBeenCalledWith(3, { enabled: false })
      );
      await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      );
    });

    test('returns focus to the status button once the disable is done', async () => {
      // Against the real query the project then shows as disabled and the
      // button offers Enable; the mock keeps it enabled, which is enough to
      // see where focus lands.
      mockUpdate();
      renderPage();

      await userEvent.click(
        screen.getByRole('button', { name: 'Disable project' })
      );
      const dialog = await screen.findByRole('dialog');
      await userEvent.click(
        within(dialog).getByRole('button', { name: 'Disable project' })
      );

      await waitFor(() =>
        expect(
          screen.getByRole('button', { name: 'Disable project' })
        ).toHaveFocus()
      );
    });

    test('cancelling the disable confirmation changes nothing', async () => {
      const updateGitHubProject = mockUpdate();
      renderPage();

      await userEvent.click(
        screen.getByRole('button', { name: 'Disable project' })
      );
      const dialog = await screen.findByRole('dialog');
      await userEvent.click(
        within(dialog).getByRole('button', { name: /cancel/i })
      );

      await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      );
      expect(updateGitHubProject).not.toHaveBeenCalled();
    });

    test('shows a failed disable inside the confirmation', async () => {
      mockUpdate(async () => {
        throw new GafaelfawrError('Gafaelfawr is unavailable', 503);
      });
      renderPage();

      await userEvent.click(
        screen.getByRole('button', { name: 'Disable project' })
      );
      const dialog = await screen.findByRole('dialog');
      await userEvent.click(
        within(dialog).getByRole('button', { name: 'Disable project' })
      );

      expect(
        await within(dialog).findByText(/gafaelfawr is unavailable/i)
      ).toBeInTheDocument();
    });

    test('enables a disabled project at once, without asking', async () => {
      mockQuery(mockProject(4));
      const updateGitHubProject = mockUpdate();
      renderPage('4');

      expect(
        screen.queryByRole('button', { name: 'Disable project' })
      ).not.toBeInTheDocument();
      await userEvent.click(
        screen.getByRole('button', { name: 'Enable project' })
      );

      await waitFor(() =>
        expect(updateGitHubProject).toHaveBeenCalledWith(4, { enabled: true })
      );
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    test('shows a refused enable inline', async () => {
      mockQuery(mockProject(4));
      mockUpdate(async () => {
        throw new GafaelfawrError(
          'Constraints overlap GitHub project 9 for lsst-sqre/old-pipeline',
          409,
          undefined,
          { errorType: 'github_project_overlap', loc: ['body', 'enabled'] }
        );
      });
      renderPage('4');

      await userEvent.click(
        screen.getByRole('button', { name: 'Enable project' })
      );

      expect(await screen.findByRole('alert')).toHaveTextContent(
        /could not enable the project.*constraints overlap github project 9/i
      );
    });
  });

  describe('deleting', () => {
    async function openDeleteModal() {
      await userEvent.click(
        screen.getByRole('button', { name: 'Delete project' })
      );
      return screen.findByRole('dialog');
    }

    test('deletes the project once confirmed and returns to the listing', async () => {
      const deleteGitHubProject = mockDelete();
      renderPage();

      const dialog = await openDeleteModal();
      expect(dialog).toHaveAccessibleDescription(/lsst-sqre\/phalanx/);
      expect(dialog).toHaveAccessibleDescription(
        /outstanding tokens are revoked/i
      );
      await userEvent.click(
        within(dialog).getByRole('button', { name: 'Delete project' })
      );

      await waitFor(() => expect(deleteGitHubProject).toHaveBeenCalledWith(3));
      await waitFor(() =>
        expect(mockPush).toHaveBeenCalledWith('/admin/github-projects')
      );
    });

    test('pauses the project query while a delete is in flight, without losing the project', async () => {
      let finishDelete: () => void = () => {};
      mockDelete(
        () =>
          new Promise<void>((resolve) => {
            finishDelete = resolve;
          })
      );
      renderPage();

      const dialog = await openDeleteModal();
      await userEvent.click(
        within(dialog).getByRole('button', { name: 'Delete project' })
      );

      // Paused through `enabled`, with the id (and so the query key) left
      // alone, so the cached project stays behind the confirmation.
      await waitFor(() => expect(lastQueryEnabled()).toBe(false));
      expect(lastQueriedId()).toBe(3);
      expect(within(dialog).getByText(/lsst-sqre\/phalanx/)).toBeVisible();

      finishDelete();
      await waitFor(() =>
        expect(mockPush).toHaveBeenCalledWith('/admin/github-projects')
      );
    });

    test('stops querying the project once it is deleted', async () => {
      renderPage();

      const dialog = await openDeleteModal();
      await userEvent.click(
        within(dialog).getByRole('button', { name: 'Delete project' })
      );

      await waitFor(() =>
        expect(mockPush).toHaveBeenCalledWith('/admin/github-projects')
      );
      expect(lastQueryEnabled()).toBe(false);
      expect(
        screen.getByText(/returning to the github projects/i)
      ).toBeInTheDocument();
    });

    test('cancelling the delete confirmation returns focus to its button', async () => {
      const deleteGitHubProject = mockDelete();
      renderPage();

      const dialog = await openDeleteModal();
      await userEvent.click(
        within(dialog).getByRole('button', { name: /cancel/i })
      );

      await waitFor(() =>
        expect(
          screen.getByRole('button', { name: 'Delete project' })
        ).toHaveFocus()
      );
      expect(deleteGitHubProject).not.toHaveBeenCalled();
      expect(mockPush).not.toHaveBeenCalled();
    });

    test('reports a failed delete in the confirmation and resumes the query', async () => {
      mockDelete(async () => {
        throw new GafaelfawrError('Permission denied', 403);
      });
      renderPage();

      const dialog = await openDeleteModal();
      await userEvent.click(
        within(dialog).getByRole('button', { name: 'Delete project' })
      );

      expect(
        await within(dialog).findByText(/admin:token/)
      ).toBeInTheDocument();
      expect(mockPush).not.toHaveBeenCalled();
      expect(lastQueryEnabled()).toBe(true);
    });
  });
});
