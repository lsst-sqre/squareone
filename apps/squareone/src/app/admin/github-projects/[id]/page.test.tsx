import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

// Mock the RSC config loader so generateMetadata can run without the
// filesystem-backed config.
vi.mock('../../../../lib/config/rsc', () => ({
  getStaticConfig: vi.fn(),
}));

// The page body is stubbed: this suite is about the scope gate around it, not
// about the detail flows (covered by GitHubProjectDetailPageClient's own
// tests).
vi.mock('./GitHubProjectDetailPageClient', () => ({
  default: ({
    projectId,
    alreadyProvisioned,
  }: {
    projectId: string;
    alreadyProvisioned?: boolean;
  }) => (
    <div>
      GitHub project detail body for {projectId}
      {alreadyProvisioned ? ', already provisioned' : ''}
    </div>
  ),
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
import GitHubProjectDetailPage, { generateMetadata } from './page';

function makeConfig(overrides: Partial<StaticConfig> = {}): StaticConfig {
  return {
    siteName: 'Rubin Science Platform',
    ...overrides,
  } as StaticConfig;
}

async function renderPageWithScopes(
  scopes: string[],
  searchParams: Record<string, string | string[] | undefined> = {}
) {
  vi.mocked(useStaticConfig).mockReturnValue(
    makeConfig() as AppConfigContextValue
  );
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

  render(
    await GitHubProjectDetailPage({
      params: Promise.resolve({ id: '42' }),
      searchParams: Promise.resolve(searchParams),
    })
  );
}

describe('GitHubProjectDetailPage generateMetadata', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('sets the page title from the route id and config.siteName', async () => {
    vi.mocked(getStaticConfig).mockResolvedValue(makeConfig());

    const metadata = await generateMetadata({
      params: Promise.resolve({ id: '42' }),
    });

    expect(metadata.title).toBe('GitHub project 42 | Rubin Science Platform');
  });
});

describe('GitHubProjectDetailPage scope gate', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('renders the page for a user holding the githubProjects scope', async () => {
    await renderPageWithScopes(['admin:token']);

    expect(
      screen.getByText('GitHub project detail body for 42')
    ).toBeInTheDocument();
  });

  test('tells the page that provisioning found the project already there', async () => {
    await renderPageWithScopes(['admin:token'], { provisioned: 'existing' });

    expect(
      screen.getByText('GitHub project detail body for 42, already provisioned')
    ).toBeInTheDocument();
  });

  test('renders the unauthorized note for a direct visit without the scope', async () => {
    // A user who holds another admin page's scope passes the section gate in
    // the layout, so arriving here directly must be refused in-page.
    await renderPageWithScopes(['admin:oidc']);

    expect(
      screen.getByRole('heading', { name: /unauthorized/i })
    ).toBeInTheDocument();
    expect(screen.getByText('admin:token')).toBeInTheDocument();
    expect(
      screen.queryByText('GitHub project detail body for 42')
    ).not.toBeInTheDocument();
  });
});
