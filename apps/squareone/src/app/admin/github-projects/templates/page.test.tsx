import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

// Mock the RSC config loader so generateMetadata can run without the
// filesystem-backed config.
vi.mock('../../../../lib/config/rsc', () => ({
  getStaticConfig: vi.fn(),
}));

// The page body is stubbed: this suite is about the scope gate around it, not
// about the listing UI (covered by GitHubProjectTemplatesPageClient's own
// tests).
vi.mock('./GitHubProjectTemplatesPageClient', () => ({
  default: () => <div>GitHub project templates page body</div>,
}));

// The gate composes AuthRequired (useUserInfo) with the page scope check
// (useUserScopes) against the `adminPageScopes` config.
vi.mock('../../../../hooks/useUserInfo', () => ({
  useUserInfo: vi.fn(),
}));

vi.mock('../../../../hooks/useUserScopes', () => ({
  useUserScopes: vi.fn(),
}));

vi.mock('../../../../hooks/useStaticConfig', () => ({
  useStaticConfig: vi.fn(),
}));

import type { UseUserInfoReturn } from '@lsst-sqre/gafaelfawr-client';
import {
  type AppConfigContextValue,
  useStaticConfig,
} from '../../../../hooks/useStaticConfig';
import { useUserInfo } from '../../../../hooks/useUserInfo';
// Import after mocking.
import { useUserScopes } from '../../../../hooks/useUserScopes';
import type { StaticConfig } from '../../../../lib/config/resolveConfigDefaults';
import { getStaticConfig } from '../../../../lib/config/rsc';
import GitHubProjectTemplatesPage, { generateMetadata } from './page';

function makeConfig(overrides: Partial<StaticConfig> = {}): StaticConfig {
  return {
    siteName: 'Rubin Science Platform',
    ...overrides,
  } as StaticConfig;
}

function renderPageWithScopes(
  scopes: string[],
  config: StaticConfig = makeConfig()
) {
  vi.mocked(useStaticConfig).mockReturnValue(config as AppConfigContextValue);
  vi.mocked(useUserInfo).mockReturnValue({
    userInfo: { username: 'testuser' } as UseUserInfoReturn['userInfo'],
    query: null,
    isLoggedIn: true,
    isLoading: false,
    isPending: false,
    error: null,
    refetch: vi.fn(),
  });
  vi.mocked(useUserScopes).mockReturnValue({
    scopes,
    hasScope: (scope: string) => scopes.includes(scope),
    isLoading: false,
    isPending: false,
    error: null,
    refetch: vi.fn(),
  });

  render(<GitHubProjectTemplatesPage />);
}

describe('GitHubProjectTemplatesPage generateMetadata', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('sets the page title from config.siteName', async () => {
    vi.mocked(getStaticConfig).mockResolvedValue(makeConfig());

    const metadata = await generateMetadata();

    expect(metadata.title).toBe(
      'GitHub project templates | Rubin Science Platform'
    );
  });

  test('uses the configured siteName when it differs', async () => {
    vi.mocked(getStaticConfig).mockResolvedValue(
      makeConfig({ siteName: 'Telescope Ops' })
    );

    const metadata = await generateMetadata();

    expect(metadata.title).toBe('GitHub project templates | Telescope Ops');
  });
});

describe('GitHubProjectTemplatesPage scope gate', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('renders the page for a user holding the githubProjects scope', () => {
    renderPageWithScopes(['admin:token']);

    expect(
      screen.getByText('GitHub project templates page body')
    ).toBeInTheDocument();
  });

  test('renders the unauthorized note for a direct visit without the scope', () => {
    // A user who holds another admin page's scope passes the section gate in
    // the layout, so arriving here directly must be refused in-page rather
    // than silently showing a page whose every request would 403.
    renderPageWithScopes(['admin:oidc']);

    expect(
      screen.getByRole('heading', { name: /unauthorized/i })
    ).toBeInTheDocument();
    expect(screen.getByText('admin:token')).toBeInTheDocument();
    expect(
      screen.queryByText('GitHub project templates page body')
    ).not.toBeInTheDocument();
  });

  test('gates on the configured githubProjects scopes, as the projects pages do', () => {
    renderPageWithScopes(
      ['admin:token'],
      makeConfig({
        adminPageScopes: { githubProjects: ['admin:github'] },
      } as Partial<StaticConfig>)
    );

    expect(
      screen.getByRole('heading', { name: /unauthorized/i })
    ).toBeInTheDocument();
    expect(screen.getByText('admin:github')).toBeInTheDocument();
  });
});
