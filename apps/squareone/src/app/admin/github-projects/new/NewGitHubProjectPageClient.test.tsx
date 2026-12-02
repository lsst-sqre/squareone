import type {
  GitHubProject,
  LoginInfo,
  UseCreateGitHubProjectReturn,
} from '@lsst-sqre/gafaelfawr-client';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import {
  type AppConfigContextValue,
  useStaticConfig,
} from '../../../../hooks/useStaticConfig';
import type { AdminPageScopes } from '../../../../lib/config/adminPageScopes';
import NewGitHubProjectPageClient from './NewGitHubProjectPageClient';

// Only the hook that reaches the network is mocked; the error class and
// `toGafaelfawrErrorInfo` stay real so the page's status branching is
// exercised the same way it is in the app.
vi.mock('@lsst-sqre/gafaelfawr-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@lsst-sqre/gafaelfawr-client')>()),
  useCreateGitHubProject: vi.fn(),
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
  useCreateGitHubProject,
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

function field(name: RegExp) {
  return screen.getByRole('textbox', { name });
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

  test('returns to the listing on Cancel', async () => {
    render(<NewGitHubProjectPageClient />);

    await userEvent.click(screen.getByRole('button', { name: /cancel/i }));

    expect(mockPush).toHaveBeenCalledWith('/admin/github-projects');
  });
});
