import type {
  GitHubProject,
  GitHubProjectTemplate,
  LoginInfo,
  UseCreateGitHubProjectReturn,
  UseProvisionGitHubProjectReturn,
} from '@lsst-sqre/gafaelfawr-client';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import {
  type AppConfigContextValue,
  useStaticConfig,
} from '../../../../hooks/useStaticConfig';
import type { AdminPageScopes } from '../../../../lib/config/adminPageScopes';
import NewGitHubProjectPageClient from './NewGitHubProjectPageClient';

// Only the hooks that reach the network are mocked; the error class and
// `toGafaelfawrErrorInfo` stay real so the page's status branching is
// exercised the same way it is in the app.
vi.mock('@lsst-sqre/gafaelfawr-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@lsst-sqre/gafaelfawr-client')>()),
  useCreateGitHubProject: vi.fn(),
  useGitHubProjectTemplates: vi.fn(),
  useProvisionGitHubProject: vi.fn(),
}));

vi.mock('../../../../hooks/useLoginInfo', () => ({
  useLoginInfo: vi.fn(),
}));

vi.mock('../../../../hooks/useRepertoireUrl', () => ({
  useRepertoireUrl: (): string | undefined => 'https://example.org/repertoire',
}));

vi.mock('../../../../hooks/useStaticConfig', () => ({
  useStaticConfig: vi.fn(),
}));

const mockPush = vi.fn();
let mockSearchParams = new URLSearchParams();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  useSearchParams: () => mockSearchParams,
}));

// Import after mocking.
import {
  GafaelfawrError,
  mockGitHubProjects,
  mockGitHubProjectTemplates,
  useCreateGitHubProject,
  useGitHubProjectTemplates,
  useProvisionGitHubProject,
} from '@lsst-sqre/gafaelfawr-client';
import { useLoginInfo } from '../../../../hooks/useLoginInfo';

const createdProject: GitHubProject = {
  ...mockGitHubProjects[0],
  id: 42,
  repository: 'lsst-sqre/sqr-120',
};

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

/**
 * Set the resolved static config. Omitting `adminPageScopes` exercises the
 * baked-in defaults (`githubProjects: ['admin:token']`).
 */
function mockConfig(adminPageScopes?: AdminPageScopes) {
  vi.mocked(useStaticConfig).mockReturnValue({
    siteName: 'Rubin Science Platform',
    ...(adminPageScopes ? { adminPageScopes } : {}),
  } as AppConfigContextValue);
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

/** Point the create hook at a given outcome and return its spy. */
function mockCreate(
  impl: UseCreateGitHubProjectReturn['createGitHubProject'] = async () =>
    createdProject
) {
  const createGitHubProject = vi.fn(impl);
  vi.mocked(useCreateGitHubProject).mockReturnValue({
    createGitHubProject,
    isCreating: false,
    error: null,
    reset: vi.fn(),
  });
  return createGitHubProject;
}

/**
 * Point the templates listing at a given outcome: by default the mock
 * templates, of which technote and times-square are enabled and legacy-docs
 * is disabled. Returns the listing's refetch spy.
 */
function mockTemplates(
  overrides: Partial<ReturnType<typeof useGitHubProjectTemplates>> = {}
) {
  const refetch = vi.fn();
  vi.mocked(useGitHubProjectTemplates).mockReturnValue({
    templates: mockGitHubProjectTemplates,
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

/** Point the provisioning hook at a given outcome and return its spy. */
function mockProvision(
  impl: UseProvisionGitHubProjectReturn['provisionGitHubProject'] = async () => ({
    project: { ...createdProject, template: 'technote' },
    created: true,
  })
) {
  const provisionGitHubProject = vi.fn(impl);
  vi.mocked(useProvisionGitHubProject).mockReturnValue({
    provisionGitHubProject,
    isProvisioning: false,
    error: null,
    reset: vi.fn(),
  });
  return provisionGitHubProject;
}

function field(name: RegExp) {
  return screen.getByRole('textbox', { name });
}

/** The template select, named by its choice. */
function templateSelect() {
  return screen.getByRole('combobox', { name: /^template/i });
}

/** Choose a template, or "None", from the template select. */
async function chooseTemplate(name: string | RegExp) {
  await userEvent.click(templateSelect());
  await userEvent.click(await screen.findByRole('option', { name }));
}

/** Fill in the repository and one scope, and submit. */
async function registerProject() {
  await userEvent.type(field(/^repository/i), 'lsst-sqre/sqr-120');
  await userEvent.click(
    screen.getByRole('checkbox', { name: /exec:linkcheck/ })
  );
  await userEvent.click(
    screen.getByRole('button', { name: /register project/i })
  );
}

describe('NewGitHubProjectPageClient', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParams = new URLSearchParams();
    mockConfig();
    mockLogin();
    mockCreate();
    mockTemplates();
    mockProvision();
  });

  test('renders the heading and the registration form', () => {
    render(<NewGitHubProjectPageClient />);

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /register a github project/i,
      })
    ).toBeInTheDocument();
    expect(field(/^repository/i)).toBeInTheDocument();
  });

  test('registers through Repertoire discovery', () => {
    render(<NewGitHubProjectPageClient />);

    expect(useCreateGitHubProject).toHaveBeenCalledWith(
      'https://example.org/repertoire'
    );
    expect(useProvisionGitHubProject).toHaveBeenCalledWith(
      'https://example.org/repertoire'
    );
    expect(useGitHubProjectTemplates).toHaveBeenCalledWith(
      'https://example.org/repertoire'
    );
  });

  test('shows a loading state while login info loads', () => {
    mockLogin({ loginInfo: null, isLoading: true });
    render(<NewGitHubProjectPageClient />);

    expect(screen.getByText(/loading/i)).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  test('says so when login info fails to load', () => {
    mockLogin({ loginInfo: null, error: new Error('boom') });
    render(<NewGitHubProjectPageClient />);

    expect(
      screen.getByText(/failed to load authentication information/i)
    ).toBeInTheDocument();
  });

  test('starts requested-by as the signed-in admin', () => {
    render(<NewGitHubProjectPageClient />);

    expect(field(/^requested by/i)).toHaveValue('gafaelfawr:vera');
  });

  test('offers the configured scopes except admin: and user: scopes', () => {
    render(<NewGitHubProjectPageClient />);

    expect(
      screen
        .getAllByRole('checkbox')
        .map((checkbox) => checkbox.getAttribute('value'))
    ).toEqual(['exec:linkcheck', 'write:docverse']);
  });

  test('disables the form and explains why without the configured scope', () => {
    mockLogin({ loginInfo: { ...mockLoginInfo, scopes: ['exec:admin'] } });
    render(<NewGitHubProjectPageClient />);

    expect(
      screen.getByText(/required to register github projects/i)
    ).toBeInTheDocument();
    expect(field(/^repository/i)).toBeDisabled();
  });

  test('follows a deployment override of the githubProjects scopes', () => {
    mockConfig({ githubProjects: ['admin:github'] });
    mockLogin({ loginInfo: { ...mockLoginInfo, scopes: ['admin:github'] } });
    render(<NewGitHubProjectPageClient />);

    expect(
      screen.queryByText(/required to register github projects/i)
    ).not.toBeInTheDocument();
    expect(field(/^repository/i)).toBeEnabled();
  });

  test('registers the project and goes to its page', async () => {
    const createGitHubProject = mockCreate();
    render(<NewGitHubProjectPageClient />);

    await registerProject();

    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith('/admin/github-projects/42')
    );
    expect(createGitHubProject).toHaveBeenCalledWith({
      repository: 'lsst-sqre/sqr-120',
      scopes: ['exec:linkcheck'],
      requested_by: 'gafaelfawr:vera',
      max_lifetime: 3600,
    });
  });

  test('sends no requested-by when the admin clears it', async () => {
    const createGitHubProject = mockCreate();
    render(<NewGitHubProjectPageClient />);

    await userEvent.clear(field(/^requested by/i));
    await registerProject();

    await waitFor(() => expect(createGitHubProject).toHaveBeenCalled());
    expect(createGitHubProject.mock.calls[0][0]).not.toHaveProperty(
      'requested_by'
    );
  });

  test('sends a custom lifetime as seconds', async () => {
    const createGitHubProject = mockCreate();
    render(<NewGitHubProjectPageClient />);

    await userEvent.click(
      screen.getByRole('combobox', { name: /maximum lifetime/i })
    );
    await userEvent.click(
      await screen.findByRole('option', { name: 'Custom' })
    );
    const amount = screen.getByRole('textbox', {
      name: /custom maximum lifetime/i,
    });
    await userEvent.clear(amount);
    await userEvent.type(amount, '3');
    await registerProject();

    await waitFor(() => expect(createGitHubProject).toHaveBeenCalled());
    expect(createGitHubProject.mock.calls[0][0].max_lifetime).toBe(10800);
  });

  test('shows a 409 overlap on the repository, keeping the input', async () => {
    mockCreate(async () => {
      throw new GafaelfawrError(
        'Constraints overlap GitHub project 3 for lsst-sqre/sqr-120',
        409,
        undefined,
        { errorType: 'github_project_overlap', loc: ['body', 'repository'] }
      );
    });
    render(<NewGitHubProjectPageClient />);

    await userEvent.type(field(/^environment/i), 'production');
    await registerProject();

    await waitFor(() =>
      expect(field(/^repository/i)).toHaveAccessibleDescription(
        expect.stringContaining('Constraints overlap GitHub project 3')
      )
    );
    expect(field(/^repository/i)).toHaveValue('lsst-sqre/sqr-120');
    expect(field(/^environment/i)).toHaveValue('production');
    expect(
      screen.getByRole('checkbox', { name: /exec:linkcheck/ })
    ).toBeChecked();
    expect(mockPush).not.toHaveBeenCalled();
  });

  test("shows a 422 scope error with Gafaelfawr's message", async () => {
    mockCreate(async () => {
      throw new GafaelfawrError(
        'Unknown scopes requested: exec:linkcheck',
        422,
        undefined,
        { errorType: 'invalid_scopes', loc: ['body', 'scopes'] }
      );
    });
    render(<NewGitHubProjectPageClient />);

    await registerProject();

    expect(
      await screen.findByText('Unknown scopes requested: exec:linkcheck')
    ).toBeInTheDocument();
    expect(field(/^repository/i)).toHaveValue('lsst-sqre/sqr-120');
  });

  test('shows an over-cap lifetime on the lifetime field', async () => {
    mockCreate(async () => {
      throw new GafaelfawrError(
        'max_lifetime must be at most 21600s',
        422,
        undefined,
        { errorType: 'invalid_max_lifetime', loc: ['body', 'max_lifetime'] }
      );
    });
    render(<NewGitHubProjectPageClient />);

    await registerProject();

    await waitFor(() =>
      expect(
        screen.getByRole('combobox', { name: /maximum lifetime/i })
      ).toHaveAccessibleDescription(
        expect.stringContaining('max_lifetime must be at most 21600s')
      )
    );
  });

  test('says nothing changed when GitHub is unavailable, and retries', async () => {
    const createGitHubProject = vi
      .fn<UseCreateGitHubProjectReturn['createGitHubProject']>()
      .mockRejectedValueOnce(
        new GafaelfawrError(
          'GitHub lookup failed, retry later',
          502,
          undefined,
          { errorType: 'github_unavailable' }
        )
      )
      .mockResolvedValueOnce(createdProject);
    mockCreate(createGitHubProject);
    render(<NewGitHubProjectPageClient />);

    await registerProject();

    expect(await screen.findByText(/nothing was changed/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));

    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith('/admin/github-projects/42')
    );
    expect(createGitHubProject).toHaveBeenCalledTimes(2);
  });

  test('explains a 404 as token exchange not being enabled here', async () => {
    mockCreate(async () => {
      throw new GafaelfawrError('Not found', 404);
    });
    render(<NewGitHubProjectPageClient />);

    await registerProject();

    expect(
      await screen.findByText(/token exchange is not enabled/i)
    ).toBeInTheDocument();
  });

  test('names the scope the API requires on a 403', async () => {
    mockCreate(async () => {
      throw new GafaelfawrError(
        'Token does not have required scope admin:token',
        403
      );
    });
    render(<NewGitHubProjectPageClient />);

    await registerProject();

    expect(
      await screen.findByText(/does not hold the admin:token scope/i)
    ).toBeInTheDocument();
  });

  describe('seeded from the URL', () => {
    function seed(query: string) {
      mockSearchParams = new URLSearchParams(query);
    }

    function lifetimeSelect() {
      return screen.getByRole('combobox', { name: /^maximum lifetime/i });
    }

    test("fills in the link's repository, scopes and workflow", () => {
      seed(
        'repository=lsst-sqre/sqr-120&scopes=exec:linkcheck&workflow=.github/workflows/ci.yaml'
      );
      render(<NewGitHubProjectPageClient />);

      expect(field(/^repository/i)).toHaveValue('lsst-sqre/sqr-120');
      expect(field(/^workflow/i)).toHaveValue('.github/workflows/ci.yaml');
      expect(
        screen.getByRole('checkbox', { name: /exec:linkcheck/ })
      ).toBeChecked();
      expect(
        screen.getByRole('checkbox', { name: /write:docverse/ })
      ).not.toBeChecked();
    });

    test('registers the seeded values', async () => {
      seed(
        'repository=lsst-sqre/sqr-120&scopes=exec:linkcheck&workflow=.github/workflows/ci.yaml'
      );
      const createGitHubProject = mockCreate();
      render(<NewGitHubProjectPageClient />);

      await userEvent.click(
        screen.getByRole('button', { name: /register project/i })
      );

      await waitFor(() =>
        expect(createGitHubProject).toHaveBeenCalledWith({
          repository: 'lsst-sqre/sqr-120',
          scopes: ['exec:linkcheck'],
          workflow: '.github/workflows/ci.yaml',
          requested_by: 'gafaelfawr:vera',
          max_lifetime: 3600,
        })
      );
    });

    test('replaces the requested-by prefill with requested_by', () => {
      seed('requested_by=slack:U024BE7LH');
      render(<NewGitHubProjectPageClient />);

      expect(field(/^requested by/i)).toHaveValue('slack:U024BE7LH');
    });

    test('clears the requested-by prefill for an empty requested_by', () => {
      seed('requested_by=');
      render(<NewGitHubProjectPageClient />);

      expect(field(/^requested by/i)).toHaveValue('');
    });

    test.each([['PT30M'], ['1800']])(
      'selects the 30-minute preset for max_lifetime=%s',
      (value) => {
        seed(`max_lifetime=${value}`);
        render(<NewGitHubProjectPageClient />);

        expect(lifetimeSelect()).toHaveTextContent('30 minutes');
      }
    );

    test('opens a max_lifetime that is not a preset as Custom', () => {
      seed('max_lifetime=PT45M');
      render(<NewGitHubProjectPageClient />);

      expect(lifetimeSelect()).toHaveTextContent('Custom');
      expect(
        screen.getByRole('textbox', { name: /custom maximum lifetime/i })
      ).toHaveValue('45');
      expect(
        screen.getByRole('combobox', { name: /lifetime unit/i })
      ).toHaveTextContent('minutes');
    });

    test('opens the identity section with the seeded identity', () => {
      seed('uid=90000&gid=90001&groups=g_developers:1001,g_ops:1002');
      render(<NewGitHubProjectPageClient />);

      expect(field(/^uid/i)).toBeVisible();
      expect(field(/^uid/i)).toHaveValue('90000');
      expect(field(/^gid/i)).toHaveValue('90001');
      expect(field(/^groups/i)).toHaveValue('g_developers:1001\ng_ops:1002');
    });

    test('leaves malformed values at their defaults without an error', async () => {
      seed('uid=abc&max_lifetime=forever&repository=lsst-sqre/sqr-120');
      const createGitHubProject = mockCreate();
      render(<NewGitHubProjectPageClient />);

      expect(field(/^uid/i)).toHaveValue('');
      expect(lifetimeSelect()).toHaveTextContent('1 hour');
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();

      await userEvent.click(
        screen.getByRole('button', { name: /register project/i })
      );
      await waitFor(() => expect(createGitHubProject).toHaveBeenCalled());
      expect(createGitHubProject.mock.calls[0][0]).not.toHaveProperty('uid');
      expect(createGitHubProject.mock.calls[0][0].max_lifetime).toBe(3600);
    });

    test('leaves out and names a scope the form does not offer', () => {
      seed('scopes=admin:token,exec:linkcheck');
      render(<NewGitHubProjectPageClient />);

      expect(
        screen.getByRole('checkbox', { name: /exec:linkcheck/ })
      ).toBeChecked();
      expect(screen.getByText(/this link asked for/i)).toHaveTextContent(
        /admin:token/
      );
    });

    test('says nothing about scopes when every seeded scope is offered', () => {
      seed('scopes=exec:linkcheck');
      render(<NewGitHubProjectPageClient />);

      expect(
        screen.queryByText(/this link asked for/i)
      ).not.toBeInTheDocument();
    });
  });

  describe('from a template', () => {
    function seed(query: string) {
      mockSearchParams = new URLSearchParams(query);
    }

    async function provision() {
      await userEvent.click(
        screen.getByRole('button', { name: 'Provision project' })
      );
    }

    test('starts with no template, registering directly', () => {
      render(<NewGitHubProjectPageClient />);

      expect(templateSelect()).toHaveTextContent(/none/i);
      expect(
        screen.getByRole('button', { name: /register project/i })
      ).toBeInTheDocument();
    });

    test('offers the enabled templates only', async () => {
      render(<NewGitHubProjectPageClient />);

      await userEvent.click(templateSelect());

      expect(
        (await screen.findAllByRole('option')).map(
          (option) => option.textContent
        )
      ).toEqual([expect.stringMatching(/none/i), 'technote', 'times-square']);
    });

    test('reduces the form to the repository, description and requested-by', async () => {
      render(<NewGitHubProjectPageClient />);

      await chooseTemplate('technote');

      expect(screen.getAllByRole('textbox').map((input) => input.id)).toEqual([
        'github-project-repository',
        'github-project-description',
        'github-project-requested-by',
      ]);
      expect(field(/^requested by/i)).toHaveValue('gafaelfawr:vera');
      expect(
        screen.getByRole('region', { name: /technote template/i })
      ).toBeInTheDocument();
      expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    });

    test('names the template summary after the chosen template', async () => {
      render(<NewGitHubProjectPageClient />);

      await chooseTemplate('times-square');

      expect(
        within(
          screen.getByRole('region', { name: /times-square template/i })
        ).getByText('production')
      ).toBeInTheDocument();
    });

    test('provisions the project and goes to its page', async () => {
      const createGitHubProject = mockCreate();
      const provisionGitHubProject = mockProvision();
      render(<NewGitHubProjectPageClient />);

      await chooseTemplate('technote');
      await userEvent.type(field(/^repository/i), 'lsst-sqre/sqr-120');
      await provision();

      await waitFor(() =>
        expect(mockPush).toHaveBeenCalledWith('/admin/github-projects/42')
      );
      expect(provisionGitHubProject).toHaveBeenCalledWith('technote', {
        repository: 'lsst-sqre/sqr-120',
        requested_by: 'gafaelfawr:vera',
      });
      expect(createGitHubProject).not.toHaveBeenCalled();
    });

    test('goes to a project that already existed, marked to say so', async () => {
      mockProvision(async () => ({
        project: { ...createdProject, template: 'technote' },
        created: false,
      }));
      render(<NewGitHubProjectPageClient />);

      await chooseTemplate('technote');
      await userEvent.type(field(/^repository/i), 'lsst-sqre/sqr-120');
      await provision();

      await waitFor(() =>
        expect(mockPush).toHaveBeenCalledWith(
          '/admin/github-projects/42?provisioned=existing'
        )
      );
    });

    test('shows a repository the template does not allow on the field, keeping the input', async () => {
      mockProvision(async () => {
        throw new GafaelfawrError(
          'Repository lsst/sqr-120 is not allowed by GitHub project template technote',
          422,
          undefined,
          {
            errorType: 'repository_not_allowed',
            loc: ['body', 'repository'],
          }
        );
      });
      render(<NewGitHubProjectPageClient />);

      await chooseTemplate('technote');
      await userEvent.type(field(/^repository/i), 'lsst/sqr-120');
      await userEvent.type(field(/^description/i), 'Docs for SQR-120');
      await provision();

      await waitFor(() =>
        expect(field(/^repository/i)).toHaveAccessibleDescription(
          expect.stringContaining('is not allowed by GitHub project template')
        )
      );
      expect(field(/^repository/i)).toHaveValue('lsst/sqr-120');
      expect(field(/^description/i)).toHaveValue('Docs for SQR-120');
      expect(mockPush).not.toHaveBeenCalled();
    });

    test('shows an unknown repository on the field', async () => {
      mockProvision(async () => {
        throw new GafaelfawrError(
          'Repository lsst-sqre/does-not-exist not found on GitHub',
          422,
          undefined,
          { errorType: 'unknown_repository', loc: ['body', 'repository'] }
        );
      });
      render(<NewGitHubProjectPageClient />);

      await chooseTemplate('technote');
      await userEvent.type(field(/^repository/i), 'lsst-sqre/does-not-exist');
      await provision();

      await waitFor(() =>
        expect(field(/^repository/i)).toHaveAccessibleDescription(
          expect.stringContaining('not found on GitHub')
        )
      );
    });

    test('shows an overlap with another project on the repository', async () => {
      mockProvision(async () => {
        throw new GafaelfawrError(
          'Constraints overlap GitHub project 3 for lsst-sqre/sqr-120',
          409,
          undefined,
          { errorType: 'github_project_overlap', loc: ['body', 'repository'] }
        );
      });
      render(<NewGitHubProjectPageClient />);

      await chooseTemplate('technote');
      await userEvent.type(field(/^repository/i), 'lsst-sqre/sqr-120');
      await provision();

      await waitFor(() =>
        expect(field(/^repository/i)).toHaveAccessibleDescription(
          expect.stringContaining('Constraints overlap GitHub project 3')
        )
      );
    });

    test('shows a derived username already in use above the form', async () => {
      mockProvision(async () => {
        throw new GafaelfawrError(
          'Username bot-gh-lsst-sqre-sqr-120 is already used by GitHub project 3',
          409,
          undefined,
          { errorType: 'duplicate_username', loc: ['body', 'username'] }
        );
      });
      render(<NewGitHubProjectPageClient />);

      await chooseTemplate('technote');
      await userEvent.type(field(/^repository/i), 'lsst-sqre/sqr-120');
      await provision();

      expect(
        await screen.findByText(/is already used by GitHub project 3/)
      ).toBeInTheDocument();
      expect(
        screen.getByText('Failed to provision the project.')
      ).toBeInTheDocument();
    });

    test('says how to go on when the template has been disabled', async () => {
      mockProvision(async () => {
        throw new GafaelfawrError(
          'GitHub project template technote is disabled',
          409,
          undefined,
          { errorType: 'template_disabled', loc: ['path', 'name'] }
        );
      });
      render(<NewGitHubProjectPageClient />);

      await chooseTemplate('technote');
      await userEvent.type(field(/^repository/i), 'lsst-sqre/sqr-120');
      await provision();

      expect(
        await screen.findByText(/technote is disabled\. enable it/i)
      ).toBeInTheDocument();
      expect(field(/^repository/i)).toHaveValue('lsst-sqre/sqr-120');
    });

    test('says nothing changed when GitHub is unavailable, and retries', async () => {
      const provisionGitHubProject = vi
        .fn<UseProvisionGitHubProjectReturn['provisionGitHubProject']>()
        .mockRejectedValueOnce(
          new GafaelfawrError(
            'GitHub lookup failed, retry later',
            502,
            undefined,
            { errorType: 'github_unavailable' }
          )
        )
        .mockResolvedValueOnce({ project: createdProject, created: true });
      mockProvision(provisionGitHubProject);
      render(<NewGitHubProjectPageClient />);

      await chooseTemplate('technote');
      await userEvent.type(field(/^repository/i), 'lsst-sqre/sqr-120');
      await provision();

      expect(
        await screen.findByText(/nothing was changed/i)
      ).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: /try again/i }));

      await waitFor(() =>
        expect(mockPush).toHaveBeenCalledWith('/admin/github-projects/42')
      );
      expect(provisionGitHubProject).toHaveBeenCalledTimes(2);
    });

    test('restores the full direct form when the template is cleared', async () => {
      const createGitHubProject = mockCreate();
      const provisionGitHubProject = mockProvision();
      render(<NewGitHubProjectPageClient />);

      await chooseTemplate('technote');
      await userEvent.type(field(/^repository/i), 'lsst-sqre/sqr-120');
      await chooseTemplate(/none/i);

      expect(field(/^workflow/i)).toBeInTheDocument();
      expect(field(/^repository/i)).toHaveValue('lsst-sqre/sqr-120');
      await userEvent.click(
        screen.getByRole('button', { name: /register project/i })
      );
      await waitFor(() => expect(createGitHubProject).toHaveBeenCalled());
      expect(provisionGitHubProject).not.toHaveBeenCalled();
    });

    test('preselects the template a link names', () => {
      seed('template=technote&repository=lsst-sqre/sqr-120');
      render(<NewGitHubProjectPageClient />);

      expect(templateSelect()).toHaveTextContent('technote');
      expect(
        screen.getByRole('region', { name: /technote template/i })
      ).toBeInTheDocument();
      expect(field(/^repository/i)).toHaveValue('lsst-sqre/sqr-120');
    });

    test.each([['legacy-docs'], ['no-such-template']])(
      'registers directly when the link names %s, saying why',
      (name) => {
        seed(`template=${name}`);
        render(<NewGitHubProjectPageClient />);

        expect(templateSelect()).toHaveTextContent(/none/i);
        expect(
          screen.getByRole('button', { name: /register project/i })
        ).toBeInTheDocument();
        expect(
          screen.getByText(/no enabled template is named/i)
        ).toHaveTextContent(name);
      }
    );

    test('waits for the templates before showing the form for a linked template', () => {
      seed('template=technote');
      mockTemplates({ templates: undefined, isLoading: true, isPending: true });
      render(<NewGitHubProjectPageClient />);

      expect(
        screen.getByText('Loading the technote template…')
      ).toBeInTheDocument();
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    });

    test('waits for a linked template while the first load is paused', () => {
      seed('template=technote');
      // A first load waiting for a network connection is pending, not loading.
      mockTemplates({
        templates: undefined,
        isLoading: false,
        isPending: true,
      });
      render(<NewGitHubProjectPageClient />);

      expect(
        screen.getByText('Loading the technote template…')
      ).toBeInTheDocument();
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    });

    test('offers the direct form while the templates load', () => {
      mockTemplates({ templates: undefined, isLoading: true, isPending: true });
      render(<NewGitHubProjectPageClient />);

      expect(templateSelect()).toBeDisabled();
      expect(field(/^repository/i)).toBeEnabled();
    });

    test('registers directly when the templates fail to load, saying why', async () => {
      const refetch = mockTemplates({
        templates: undefined,
        error: new GafaelfawrError('Service unavailable', 503),
      });
      seed('template=technote');
      render(<NewGitHubProjectPageClient />);

      expect(
        screen.queryByRole('combobox', { name: /^template/i })
      ).not.toBeInTheDocument();
      expect(
        screen.getByText(/templates could not be loaded/i)
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /register project/i })
      ).toBeInTheDocument();

      await userEvent.click(
        screen.getByRole('button', { name: /reload templates/i })
      );
      expect(refetch).toHaveBeenCalled();
    });

    test('keeps the chosen template when a refetch of the templates fails', async () => {
      const provisionGitHubProject = mockProvision();
      const { rerender } = render(<NewGitHubProjectPageClient />);

      await chooseTemplate('technote');
      // TanStack Query keeps the loaded templates when a refetch fails.
      mockTemplates({ error: new GafaelfawrError('Service unavailable', 503) });
      rerender(<NewGitHubProjectPageClient />);

      expect(templateSelect()).toHaveTextContent('technote');
      expect(templateSelect()).toBeEnabled();
      await userEvent.type(field(/^repository/i), 'lsst-sqre/sqr-120');
      await provision();

      await waitFor(() =>
        expect(provisionGitHubProject).toHaveBeenCalledWith('technote', {
          repository: 'lsst-sqre/sqr-120',
          requested_by: 'gafaelfawr:vera',
        })
      );
    });

    test('says the template list could not be refreshed, and reloads it', async () => {
      const refetch = mockTemplates({
        error: new GafaelfawrError('Service unavailable', 503),
      });
      render(<NewGitHubProjectPageClient />);

      const warning = screen.getByRole('alert');
      expect(warning).toHaveTextContent(
        /could not refresh the template list\. service unavailable/i
      );
      expect(
        screen.queryByText(/can only be registered directly/i)
      ).not.toBeInTheDocument();

      await userEvent.click(
        within(warning).getByRole('button', { name: 'Reload templates' })
      );
      expect(refetch).toHaveBeenCalled();
    });

    test('offers no retry when Gafaelfawr refuses the templates', () => {
      mockTemplates({
        templates: undefined,
        error: new GafaelfawrError('Permission denied', 403),
      });
      render(<NewGitHubProjectPageClient />);

      expect(
        screen.getByText(/templates could not be loaded/i)
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: /reload templates/i })
      ).not.toBeInTheDocument();
    });

    describe('with scopes the form does not offer', () => {
      function droppedScopesWarning() {
        return screen.queryByText(/this link asked for/i);
      }

      test('says nothing about them when the linked template sets the scopes', () => {
        seed('template=technote&scopes=admin:token');
        render(<NewGitHubProjectPageClient />);

        expect(templateSelect()).toHaveTextContent('technote');
        expect(droppedScopesWarning()).not.toBeInTheDocument();
      });

      test('says nothing about them while the linked template loads', () => {
        seed('template=technote&scopes=admin:token');
        mockTemplates({
          templates: undefined,
          isLoading: true,
          isPending: true,
        });
        render(<NewGitHubProjectPageClient />);

        expect(
          screen.getByText('Loading the technote template…')
        ).toBeInTheDocument();
        expect(droppedScopesWarning()).not.toBeInTheDocument();
      });

      test('names them once "None" is chosen, and not for a template', async () => {
        seed('template=technote&scopes=admin:token');
        render(<NewGitHubProjectPageClient />);

        await chooseTemplate(/none/i);
        expect(droppedScopesWarning()).toHaveTextContent(/admin:token/);

        await chooseTemplate('times-square');
        expect(droppedScopesWarning()).not.toBeInTheDocument();
      });

      test.each([['legacy-docs'], ['no-such-template']])(
        'names them when the link names %s, which is not on offer',
        (name) => {
          seed(`template=${name}&scopes=admin:token`);
          render(<NewGitHubProjectPageClient />);

          expect(droppedScopesWarning()).toHaveTextContent(/admin:token/);
        }
      );

      test('names them when the templates fail to load', () => {
        seed('template=technote&scopes=admin:token');
        mockTemplates({
          templates: undefined,
          error: new GafaelfawrError('Service unavailable', 503),
        });
        render(<NewGitHubProjectPageClient />);

        expect(droppedScopesWarning()).toHaveTextContent(/admin:token/);
      });
    });

    test('says when no template is enabled', () => {
      mockTemplates({
        templates: mockGitHubProjectTemplates.filter(
          (template) => !template.enabled
        ),
      });
      render(<NewGitHubProjectPageClient />);

      expect(templateSelect()).toBeDisabled();
      expect(templateSelect()).toHaveAccessibleDescription(
        /no template is enabled/i
      );
    });

    test('disables the template select without the configured scope', () => {
      mockLogin({ loginInfo: { ...mockLoginInfo, scopes: ['exec:admin'] } });
      render(<NewGitHubProjectPageClient />);

      expect(templateSelect()).toBeDisabled();
    });
  });

  test('returns to the listing on Cancel', async () => {
    render(<NewGitHubProjectPageClient />);

    await userEvent.click(screen.getByRole('button', { name: /cancel/i }));

    expect(mockPush).toHaveBeenCalledWith('/admin/github-projects');
  });
});
