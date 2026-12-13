import type {
  GitHubProjectTemplate,
  LoginInfo,
  UseCreateGitHubProjectTemplateReturn,
} from '@lsst-sqre/gafaelfawr-client';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import {
  type AppConfigContextValue,
  useStaticConfig,
} from '../../../../../hooks/useStaticConfig';
import type { AdminPageScopes } from '../../../../../lib/config/adminPageScopes';
import NewGitHubProjectTemplatePageClient from './NewGitHubProjectTemplatePageClient';

// Only the hook that reaches the network is mocked; the error class and
// `toGafaelfawrErrorInfo` stay real so the page's status branching is
// exercised the same way it is in the app.
vi.mock('@lsst-sqre/gafaelfawr-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@lsst-sqre/gafaelfawr-client')>()),
  useCreateGitHubProjectTemplate: vi.fn(),
}));

vi.mock('../../../../../hooks/useLoginInfo', () => ({
  useLoginInfo: vi.fn(),
}));

vi.mock('../../../../../hooks/useRepertoireUrl', () => ({
  useRepertoireUrl: (): string | undefined => 'https://example.org/repertoire',
}));

vi.mock('../../../../../hooks/useStaticConfig', () => ({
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
  mockGitHubProjectTemplates,
  useCreateGitHubProjectTemplate,
} from '@lsst-sqre/gafaelfawr-client';
import { useLoginInfo } from '../../../../../hooks/useLoginInfo';

const createdTemplate: GitHubProjectTemplate = {
  ...mockGitHubProjectTemplates[0],
  name: 'sqr',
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
  impl: UseCreateGitHubProjectTemplateReturn['createGitHubProjectTemplate'] = async () =>
    createdTemplate
) {
  const createGitHubProjectTemplate = vi.fn(impl);
  vi.mocked(useCreateGitHubProjectTemplate).mockReturnValue({
    createGitHubProjectTemplate,
    isCreating: false,
    error: null,
    reset: vi.fn(),
  });
  return createGitHubProjectTemplate;
}

function field(name: RegExp) {
  return screen.getByRole('textbox', { name });
}

/** Fill in a name, one owner and one scope, and submit. */
async function createTemplate() {
  await userEvent.type(field(/^name/i), 'sqr');
  await userEvent.type(field(/^owners/i), 'lsst-sqre');
  await userEvent.click(
    screen.getByRole('checkbox', { name: /write:docverse/ })
  );
  await userEvent.click(
    screen.getByRole('button', { name: /create template/i })
  );
}

describe('NewGitHubProjectTemplatePageClient', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParams = new URLSearchParams();
    mockConfig();
    mockLogin();
    mockCreate();
  });

  test('renders the heading and the template form', () => {
    render(<NewGitHubProjectTemplatePageClient />);

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /new github project template/i,
      })
    ).toBeInTheDocument();
    expect(field(/^name/i)).toBeInTheDocument();
    expect(field(/^owners/i)).toBeInTheDocument();
  });

  test('creates through Repertoire discovery', () => {
    render(<NewGitHubProjectTemplatePageClient />);

    expect(useCreateGitHubProjectTemplate).toHaveBeenCalledWith(
      'https://example.org/repertoire'
    );
  });

  test('shows a loading state while login info loads', () => {
    mockLogin({ loginInfo: null, isLoading: true });
    render(<NewGitHubProjectTemplatePageClient />);

    expect(screen.getByText(/loading/i)).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  test('says so when login info fails to load', () => {
    mockLogin({ loginInfo: null, error: new Error('boom') });
    render(<NewGitHubProjectTemplatePageClient />);

    expect(
      screen.getByText(/failed to load authentication information/i)
    ).toBeInTheDocument();
  });

  test('offers the configured scopes except admin: and user: scopes', () => {
    render(<NewGitHubProjectTemplatePageClient />);

    expect(
      screen
        .getAllByRole('checkbox')
        .map((checkbox) => checkbox.getAttribute('value'))
    ).toEqual(['exec:linkcheck', 'write:docverse']);
  });

  test('disables the form and explains why without the configured scope', () => {
    mockLogin({ loginInfo: { ...mockLoginInfo, scopes: ['exec:admin'] } });
    render(<NewGitHubProjectTemplatePageClient />);

    expect(
      screen.getByText(/required to create github project templates/i)
    ).toBeInTheDocument();
    expect(field(/^name/i)).toBeDisabled();
  });

  test('follows a deployment override of the githubProjects scopes', () => {
    mockConfig({ githubProjects: ['admin:github'] });
    mockLogin({ loginInfo: { ...mockLoginInfo, scopes: ['admin:github'] } });
    render(<NewGitHubProjectTemplatePageClient />);

    expect(
      screen.queryByText(/required to create github project templates/i)
    ).not.toBeInTheDocument();
    expect(field(/^name/i)).toBeEnabled();
  });

  test('creates the template and goes to its page', async () => {
    const createGitHubProjectTemplate = mockCreate();
    render(<NewGitHubProjectTemplatePageClient />);

    await createTemplate();

    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith(
        '/admin/github-projects/templates/sqr'
      )
    );
    expect(createGitHubProjectTemplate).toHaveBeenCalledWith({
      name: 'sqr',
      owners: ['lsst-sqre'],
      scopes: ['write:docverse'],
      max_lifetime: 3600,
    });
  });

  test('sends every owner and the repository pattern', async () => {
    const createGitHubProjectTemplate = mockCreate();
    render(<NewGitHubProjectTemplatePageClient />);

    await userEvent.type(field(/^name/i), 'sqr');
    await userEvent.type(field(/^owners/i), 'lsst-sqre{Enter}lsst-dm');
    await userEvent.type(field(/^repository pattern/i), '^sqr-[[0-9]{{3}$');
    await userEvent.click(
      screen.getByRole('button', { name: /create template/i })
    );

    await waitFor(() => expect(createGitHubProjectTemplate).toHaveBeenCalled());
    expect(createGitHubProjectTemplate.mock.calls[0][0]).toMatchObject({
      owners: ['lsst-sqre', 'lsst-dm'],
      repository_pattern: '^sqr-[0-9]{3}$',
    });
  });

  test('catches an invalid name before sending anything', async () => {
    const createGitHubProjectTemplate = mockCreate();
    render(<NewGitHubProjectTemplatePageClient />);

    await userEvent.type(field(/^name/i), 'SQR Notes');
    await userEvent.type(field(/^owners/i), 'lsst-sqre');
    await userEvent.click(
      screen.getByRole('button', { name: /create template/i })
    );

    expect(
      await screen.findByText(/^Name must be lowercase letters/)
    ).toBeInTheDocument();
    expect(createGitHubProjectTemplate).not.toHaveBeenCalled();
  });

  test('catches an empty owners list before sending anything', async () => {
    const createGitHubProjectTemplate = mockCreate();
    render(<NewGitHubProjectTemplatePageClient />);

    await userEvent.type(field(/^name/i), 'sqr');
    await userEvent.click(
      screen.getByRole('button', { name: /create template/i })
    );

    expect(
      await screen.findByText(/enter at least one github organization or user/i)
    ).toBeInTheDocument();
    expect(createGitHubProjectTemplate).not.toHaveBeenCalled();
  });

  test('shows a 409 for a name in use on the name, keeping the input', async () => {
    mockCreate(async () => {
      throw new GafaelfawrError(
        'GitHub project template sqr already exists',
        409,
        undefined,
        { errorType: 'duplicate_template', loc: ['body', 'name'] }
      );
    });
    render(<NewGitHubProjectTemplatePageClient />);

    await userEvent.type(field(/^environment/i), 'production');
    await createTemplate();

    await waitFor(() =>
      expect(field(/^name/i)).toHaveAccessibleDescription(
        expect.stringContaining('GitHub project template sqr already exists')
      )
    );
    expect(field(/^name/i)).toHaveValue('sqr');
    expect(field(/^owners/i)).toHaveValue('lsst-sqre');
    expect(field(/^environment/i)).toHaveValue('production');
    expect(
      screen.getByRole('checkbox', { name: /write:docverse/ })
    ).toBeChecked();
    expect(mockPush).not.toHaveBeenCalled();
  });

  test('shows an unknown owner on the owners, keeping the input', async () => {
    mockCreate(async () => {
      throw new GafaelfawrError(
        'GitHub owner no-such-owner not found',
        422,
        undefined,
        { errorType: 'unknown_owner', loc: ['body', 'owners'] }
      );
    });
    render(<NewGitHubProjectTemplatePageClient />);

    await userEvent.type(field(/^name/i), 'sqr');
    await userEvent.type(field(/^owners/i), 'lsst-sqre{Enter}no-such-owner');
    await userEvent.click(
      screen.getByRole('button', { name: /create template/i })
    );

    await waitFor(() =>
      expect(field(/^owners/i)).toHaveAccessibleDescription(
        expect.stringContaining('GitHub owner no-such-owner not found')
      )
    );
    expect(field(/^owners/i)).toHaveValue('lsst-sqre\nno-such-owner');
    expect(field(/^name/i)).toHaveValue('sqr');
    expect(mockPush).not.toHaveBeenCalled();
  });

  test("shows a 422 scope error with Gafaelfawr's message", async () => {
    mockCreate(async () => {
      throw new GafaelfawrError(
        'Unknown scopes requested: write:docverse',
        422,
        undefined,
        { errorType: 'invalid_scopes', loc: ['body', 'scopes'] }
      );
    });
    render(<NewGitHubProjectTemplatePageClient />);

    await createTemplate();

    expect(
      await screen.findByText('Unknown scopes requested: write:docverse')
    ).toBeInTheDocument();
    expect(field(/^name/i)).toHaveValue('sqr');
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
    render(<NewGitHubProjectTemplatePageClient />);

    await createTemplate();

    await waitFor(() =>
      expect(
        screen.getByRole('combobox', { name: /maximum lifetime/i })
      ).toHaveAccessibleDescription(
        expect.stringContaining('max_lifetime must be at most 21600s')
      )
    );
  });

  test('says nothing changed when GitHub is unavailable, and retries', async () => {
    const createGitHubProjectTemplate = vi
      .fn<UseCreateGitHubProjectTemplateReturn['createGitHubProjectTemplate']>()
      .mockRejectedValueOnce(
        new GafaelfawrError(
          'GitHub lookup failed, retry later',
          502,
          undefined,
          { errorType: 'github_unavailable' }
        )
      )
      .mockResolvedValueOnce(createdTemplate);
    mockCreate(createGitHubProjectTemplate);
    render(<NewGitHubProjectTemplatePageClient />);

    await createTemplate();

    expect(
      await screen.findByText(/look up the template's owners/i)
    ).toHaveTextContent(/nothing was changed/i);
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));

    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith(
        '/admin/github-projects/templates/sqr'
      )
    );
    expect(createGitHubProjectTemplate).toHaveBeenCalledTimes(2);
  });

  test('explains a 404 as token exchange not being enabled here', async () => {
    mockCreate(async () => {
      throw new GafaelfawrError('Not found', 404);
    });
    render(<NewGitHubProjectTemplatePageClient />);

    await createTemplate();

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
    render(<NewGitHubProjectTemplatePageClient />);

    await createTemplate();

    expect(
      await screen.findByText(/does not hold the admin:token scope/i)
    ).toBeInTheDocument();
  });

  describe('seeded from the URL', () => {
    function seed(query: string) {
      mockSearchParams = new URLSearchParams(query);
    }

    test("fills in the link's name, owners and scopes", () => {
      seed('name=technote&owners=lsst-sqre,lsst-dm&scopes=write:docverse');
      render(<NewGitHubProjectTemplatePageClient />);

      expect(field(/^name/i)).toHaveValue('technote');
      expect(field(/^owners/i)).toHaveValue('lsst-sqre\nlsst-dm');
      expect(
        screen.getByRole('checkbox', { name: /write:docverse/ })
      ).toBeChecked();
      expect(
        screen.getByRole('checkbox', { name: /exec:linkcheck/ })
      ).not.toBeChecked();
    });

    test('creates the seeded values', async () => {
      seed(
        'name=technote&owners=lsst-sqre,lsst-dm&scopes=write:docverse&repository_pattern=^[a-z]%2B-[0-9]{3,}$&workflow=lsst-sqre/rubin-sphinx-technote-workflows/.github/workflows/ci.yaml&max_lifetime=PT30M'
      );
      const createGitHubProjectTemplate = mockCreate();
      render(<NewGitHubProjectTemplatePageClient />);

      await userEvent.click(
        screen.getByRole('button', { name: /create template/i })
      );

      await waitFor(() =>
        expect(createGitHubProjectTemplate).toHaveBeenCalledWith({
          name: 'technote',
          owners: ['lsst-sqre', 'lsst-dm'],
          repository_pattern: '^[a-z]+-[0-9]{3,}$',
          workflow:
            'lsst-sqre/rubin-sphinx-technote-workflows/.github/workflows/ci.yaml',
          scopes: ['write:docverse'],
          max_lifetime: 1800,
        })
      );
    });

    test('opens the identity section with the seeded identity', () => {
      seed('uid=90000&gid=90001&groups=g_developers:1001');
      render(<NewGitHubProjectTemplatePageClient />);

      expect(field(/^uid/i)).toBeVisible();
      expect(field(/^uid/i)).toHaveValue('90000');
      expect(field(/^groups/i)).toHaveValue('g_developers:1001');
    });

    test('leaves out and names a scope the form does not offer', () => {
      seed('scopes=admin:token,write:docverse');
      render(<NewGitHubProjectTemplatePageClient />);

      expect(
        screen.getByRole('checkbox', { name: /write:docverse/ })
      ).toBeChecked();
      expect(screen.getByText(/this link asked for/i)).toHaveTextContent(
        /admin:token/
      );
    });
  });

  test('returns to the templates listing on Cancel', async () => {
    render(<NewGitHubProjectTemplatePageClient />);

    await userEvent.click(screen.getByRole('button', { name: /cancel/i }));

    expect(mockPush).toHaveBeenCalledWith('/admin/github-projects/templates');
  });
});
