/**
 * Mock data for Gafaelfawr API responses.
 *
 * Hand-written, realistic mock data for development and testing.
 */
import type {
  GitHubProject,
  GitHubProjectTemplate,
  LoginInfo,
  OIDCClient,
  TokenChangeHistoryEntry,
  TokenInfo,
  UserInfo,
} from './schemas';

/**
 * Mock user info for an authenticated user.
 */
export const mockUserInfo: UserInfo = {
  username: 'testuser',
  name: 'Test User',
  email: 'testuser@example.com',
  uid: 1000,
  gid: 1000,
  groups: [
    { name: 'science', id: 100 },
    { name: 'developers', id: 101 },
  ],
  quota: {
    api: {
      tap: 100,
    },
    disk: {
      '/home': 32212254720, // 30 GiB
    },
    notebook: {
      cpu: 4,
      memory: 16,
      spawn: true,
    },
    tap: {
      // One TAP service with a data-scanned (bytes processed) quota and one
      // without, so the quotas page shows both shapes.
      qserv: {
        concurrent: 5,
        bytes_processed: 10737418240, // 10 GiB
      },
      ssotap: {
        concurrent: 2,
      },
    },
  },
};

/**
 * Mock user info for an unauthenticated user.
 */
export const mockUnauthenticatedUserInfo: UserInfo = {
  username: '',
  name: null,
  email: null,
  uid: null,
  gid: null,
  groups: [],
  quota: null,
};

/**
 * Mock login info with CSRF token and available scopes.
 */
export const mockLoginInfo: LoginInfo = {
  csrf: 'mock-csrf-token-abc123def456',
  username: 'testuser',
  scopes: ['read:tap', 'exec:notebook', 'read:image'],
  config: {
    scopes: [
      { name: 'read:tap', description: 'Query TAP services' },
      { name: 'exec:notebook', description: 'Run notebooks in Nublado' },
      { name: 'read:image', description: 'Read images from the archive' },
      { name: 'admin:token', description: 'Administer user tokens' },
      { name: 'exec:admin', description: 'Administer the Science Platform' },
      { name: 'exec:portal', description: 'Use the Firefly portal' },
    ],
  },
};

/**
 * Mock user tokens list.
 */
export const mockTokens: TokenInfo[] = [
  {
    username: 'testuser',
    token_type: 'session',
    service: null,
    scopes: ['read:tap', 'exec:notebook'],
    created: Math.floor(Date.now() / 1000) - 86400, // 1 day ago
    expires: Math.floor(Date.now() / 1000) + 86400 * 6, // 6 days from now
    token: 'gt-abc123def456ghij789', // 22 chars
    token_name: null,
    last_used: null,
    parent: null,
  },
  {
    username: 'testuser',
    token_type: 'user',
    service: null,
    scopes: ['read:tap'],
    created: Math.floor(Date.now() / 1000) - 86400 * 30, // 30 days ago
    expires: Math.floor(Date.now() / 1000) + 86400 * 335, // ~11 months from now
    token: 'gt-user1234567890ab1cd', // 22 chars
    token_name: 'TAP access token',
    last_used: null,
    parent: null,
  },
  {
    username: 'testuser',
    token_type: 'user',
    service: null,
    scopes: ['read:tap', 'read:image'],
    created: Math.floor(Date.now() / 1000) - 86400 * 7, // 7 days ago
    expires: null, // Never expires
    token: 'gt-mytoken12345678abcd', // 22 chars
    token_name: 'CI Pipeline Token',
    last_used: null,
    parent: null,
  },
  {
    username: 'testuser',
    token_type: 'notebook',
    service: null,
    scopes: ['read:tap', 'exec:notebook'],
    created: Math.floor(Date.now() / 1000) - 3600, // 1 hour ago
    expires: Math.floor(Date.now() / 1000) + 3600 * 23, // 23 hours from now
    token: 'gt-notebook123456789ab', // 22 chars
    token_name: null,
    last_used: null,
    parent: 'gt-abc123def456ghij789', // 22 chars
  },
];

/**
 * Mock token for a specific token detail request.
 */
export const mockTokenDetail: TokenInfo = mockTokens[1];

/**
 * Mock token change history entries.
 */
export const mockTokenHistory: TokenChangeHistoryEntry[] = [
  {
    token: 'gt-mytoken12345678abcd', // 22 chars
    username: 'testuser',
    token_type: 'user',
    token_name: 'CI Pipeline Token',
    parent: null,
    scopes: ['read:tap', 'read:image'],
    service: null,
    expires: null,
    actor: 'testuser',
    action: 'create',
    old_token_name: null,
    old_scopes: null,
    old_expires: null,
    ip_address: '192.168.1.100',
    event_time: Math.floor(Date.now() / 1000) - 86400 * 7,
  },
  {
    token: 'gt-user1234567890ab1cd', // 22 chars
    username: 'testuser',
    token_type: 'user',
    token_name: 'TAP access token',
    parent: null,
    scopes: ['read:tap'],
    service: null,
    expires: Math.floor(Date.now() / 1000) + 86400 * 335,
    actor: 'testuser',
    action: 'create',
    old_token_name: null,
    old_scopes: null,
    old_expires: null,
    ip_address: '192.168.1.100',
    event_time: Math.floor(Date.now() / 1000) - 86400 * 30,
  },
  {
    token: 'gt-oldtoken12345678901', // 22 chars
    username: 'testuser',
    token_type: 'user',
    token_name: 'Old API Token',
    parent: null,
    scopes: ['read:tap'],
    service: null,
    expires: Math.floor(Date.now() / 1000) - 86400 * 10,
    actor: 'testuser',
    action: 'revoke',
    old_token_name: null,
    old_scopes: null,
    old_expires: null,
    ip_address: '192.168.1.100',
    event_time: Math.floor(Date.now() / 1000) - 86400 * 15,
  },
  {
    token: 'gt-editedtoken12345678', // 22 chars
    username: 'testuser',
    token_type: 'user',
    token_name: 'Renamed Token',
    parent: null,
    scopes: ['read:tap', 'exec:notebook'],
    service: null,
    expires: Math.floor(Date.now() / 1000) + 86400 * 100,
    actor: 'testuser',
    action: 'edit',
    old_token_name: 'Original Token Name',
    old_scopes: ['read:tap'],
    old_expires: null,
    ip_address: '192.168.1.100',
    event_time: Math.floor(Date.now() / 1000) - 86400 * 45,
  },
];

/**
 * Generate a random 22-character token key.
 */
export function generateMockTokenKey(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let result = 'gt-';
  for (let i = 0; i < 19; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

/**
 * Generate a mock token with custom properties.
 */
export function generateMockToken(
  overrides: Partial<TokenInfo> = {}
): TokenInfo {
  return {
    username: 'testuser',
    token_type: 'user',
    service: null,
    scopes: ['read:tap'],
    created: Math.floor(Date.now() / 1000),
    expires: Math.floor(Date.now() / 1000) + 86400 * 365,
    token: generateMockTokenKey(),
    token_name: 'Generated Token',
    last_used: null,
    parent: null,
    ...overrides,
  };
}

/** Seconds since the epoch for an ISO 8601 time, as Gafaelfawr reports. */
function epochSeconds(iso: string): number {
  return Date.parse(iso) / 1000;
}

/**
 * Mock service tokens across several bot users, as the admin token listing
 * (`GET /auth/api/v1/tokens?token_type=service`) returns them.
 *
 * Includes two tokens for `bot-mobu` and one for `bot-mobu-tap`, so a
 * `bot-mobu` prefix filter and an exact `bot-mobu` filter give different
 * results, a spread of scopes, and both expiring and non-expiring tokens.
 * Service tokens never have a name or a parent. Timestamps are fixed (not
 * relative to `Date.now()`) so stories and tests stay stable across runs.
 * Listed in Gafaelfawr's default order: newest first.
 */
export const mockServiceTokens: TokenInfo[] = [
  {
    username: 'bot-mobu',
    token_type: 'service',
    service: null,
    scopes: ['exec:notebook', 'exec:portal', 'read:image', 'read:tap'],
    created: epochSeconds('2026-10-02T08:15:00Z'),
    expires: epochSeconds('2027-10-02T08:15:00Z'),
    token: 'kMobu1nb7XqP2wLr9TsVa0',
    token_name: null,
    last_used: null,
    parent: null,
  },
  {
    username: 'bot-times-square',
    token_type: 'service',
    service: null,
    scopes: ['exec:notebook'],
    created: epochSeconds('2026-07-21T13:40:00Z'),
    expires: null,
    token: 'TsQr8vLm2Kp0Yx4Wd7Nc1e',
    token_name: null,
    last_used: null,
    parent: null,
  },
  {
    username: 'bot-mobu-tap',
    token_type: 'service',
    service: null,
    scopes: ['read:tap'],
    created: epochSeconds('2026-05-11T17:05:00Z'),
    expires: epochSeconds('2027-05-11T17:05:00Z'),
    token: 'Tap9Hs3Jd5Qw1Ze8Rb6Uy2',
    token_name: null,
    last_used: null,
    parent: null,
  },
  {
    username: 'bot-vo-cutouts',
    token_type: 'service',
    service: null,
    scopes: ['read:image'],
    created: epochSeconds('2026-02-03T10:00:00Z'),
    expires: null,
    token: 'Vc7Pk2Lx9Mq4Tb1Wn6Hs3a',
    token_name: null,
    last_used: null,
    parent: null,
  },
  {
    username: 'bot-noteburst',
    token_type: 'service',
    service: null,
    scopes: ['exec:notebook', 'read:image', 'read:tap'],
    created: epochSeconds('2025-11-18T09:30:00Z'),
    expires: null,
    token: 'Nb4Xe8Gt1Ra6Ky3Pu9Lw0d',
    token_name: null,
    last_used: null,
    parent: null,
  },
  {
    username: 'bot-portal-monitor',
    token_type: 'service',
    service: null,
    scopes: ['exec:portal', 'read:tap'],
    created: epochSeconds('2025-06-30T22:45:00Z'),
    expires: epochSeconds('2026-12-31T00:00:00Z'),
    token: 'Pm2Dq7Js5Vh0Bz9Xc4Fk8m',
    token_name: null,
    last_used: null,
    parent: null,
  },
  {
    username: 'bot-mobu',
    token_type: 'service',
    service: null,
    scopes: ['exec:notebook', 'read:tap'],
    created: epochSeconds('2024-09-09T12:00:00Z'),
    expires: null,
    token: 'Mb0Ld6Wy3Hp8Sx2Ga5Qt7n',
    token_name: null,
    last_used: null,
    parent: null,
  },
  {
    username: 'bot-sqrbot',
    token_type: 'service',
    service: null,
    scopes: ['admin:token'],
    created: epochSeconds('2024-03-14T16:20:00Z'),
    expires: null,
    token: 'Sq5Rb1Ot9Kv4Ne7Ji2Ac6h',
    token_name: null,
    last_used: null,
    parent: null,
  },
];

/**
 * Mock OpenID Connect clients.
 *
 * Shared by the package's tests, Storybook stories, and the squareone dev
 * server's in-memory `oidcClientsStore`, so all three exercise the same shapes.
 * Timestamps are fixed (not relative to `Date.now()`) so snapshots and the dev
 * list stay stable across runs.
 */
export const mockOidcClients: OIDCClient[] = [
  {
    client_id: 'a1b2c3d4-0000-4000-8000-000000000001',
    return_uri: 'https://chronograf.example.org/oauth/callback',
    description: 'Chronograf dashboards',
    notes: 'Owned by the SQuaRE team; rotate before the next release.',
    url: 'https://chronograf.example.org/',
    last_modified_by: 'vera',
    created: '2026-01-14T09:30:00Z',
    last_modified: '2026-03-02T16:45:00Z',
  },
  {
    client_id: 'a1b2c3d4-0000-4000-8000-000000000002',
    return_uri: 'https://argocd.example.org/auth/callback',
    description: 'Argo CD',
    notes: null,
    url: null,
    last_modified_by: 'rubin',
    created: '2026-02-20T11:05:00Z',
    last_modified: '2026-02-20T11:05:00Z',
  },
];

/**
 * Mock GitHub Actions token exchange projects.
 *
 * Covers the shapes the admin UI has to render: projects provisioned from the
 * `technote` template (one requested from Slack), a hand-registered project
 * with a ref constraint and identity fields, a disabled project, and one with
 * an `environment` constraint and no scopes. Timestamps are fixed, as for
 * {@link mockOidcClients}, so listings stay stable.
 */
export const mockGitHubProjects: GitHubProject[] = [
  {
    id: 1,
    template: 'technote',
    description: 'Documentation builds for SQR-062',
    requested_by: 'slack:U024BE7LH',
    username: 'bot-gh-lsst-sqre-sqr-062',
    repository: 'lsst-sqre/sqr-062',
    repository_id: 512000001,
    repository_owner_id: 21232254,
    workflow:
      'lsst-sqre/rubin-sphinx-technote-workflows/.github/workflows/ci.yaml',
    environment: null,
    ref: null,
    scopes: ['write:docverse', 'exec:linkcheck'],
    max_lifetime: 'PT1H',
    uid: null,
    gid: null,
    groups: null,
    enabled: true,
    created: '2026-10-05T14:20:00Z',
    created_by: 'bot-templatebot',
    modified: '2026-10-05T14:20:00Z',
    modified_by: 'bot-templatebot',
  },
  {
    id: 2,
    template: 'technote',
    description: 'Documentation builds for SQR-120',
    requested_by: 'gafaelfawr:vera',
    username: 'bot-gh-lsst-sqre-sqr-120',
    repository: 'lsst-sqre/sqr-120',
    repository_id: 512000002,
    repository_owner_id: 21232254,
    workflow:
      'lsst-sqre/rubin-sphinx-technote-workflows/.github/workflows/ci.yaml',
    environment: null,
    ref: null,
    scopes: ['write:docverse', 'exec:linkcheck'],
    max_lifetime: 'PT1H',
    uid: null,
    gid: null,
    groups: null,
    enabled: true,
    created: '2026-11-12T09:00:00Z',
    created_by: 'vera',
    modified: '2026-11-12T09:00:00Z',
    modified_by: 'vera',
  },
  {
    id: 3,
    template: null,
    description: 'Nightly link checks for the Phalanx docs',
    requested_by: null,
    username: 'bot-gh-lsst-sqre-phalanx',
    repository: 'lsst-sqre/phalanx',
    repository_id: 512000003,
    repository_owner_id: 21232254,
    workflow: '.github/workflows/linkcheck.yaml',
    environment: null,
    ref: 'refs/heads/main',
    scopes: ['exec:linkcheck'],
    max_lifetime: 'PT30M',
    uid: 4200001,
    gid: 4200001,
    groups: [{ name: 'g_linkcheck', id: 4200002 }],
    enabled: true,
    created: '2026-09-18T16:45:00Z',
    created_by: 'rubin',
    modified: '2026-10-01T10:15:00Z',
    modified_by: 'vera',
  },
  {
    id: 4,
    template: null,
    description: 'Retired release pipeline, kept for the audit trail',
    requested_by: 'gafaelfawr:rubin',
    username: 'bot-gh-lsst-sqre-old-pipeline',
    repository: 'lsst-sqre/old-pipeline',
    repository_id: 512000004,
    repository_owner_id: 21232254,
    workflow: null,
    environment: null,
    ref: 'refs/tags/',
    scopes: ['write:docverse'],
    max_lifetime: 'PT15M',
    uid: null,
    gid: null,
    groups: null,
    enabled: false,
    created: '2026-06-02T08:00:00Z',
    created_by: 'rubin',
    modified: '2026-09-30T12:00:00Z',
    modified_by: 'rubin',
  },
  {
    id: 5,
    template: null,
    description: null,
    requested_by: null,
    username: 'bot-gh-lsst-times-square-notebooks',
    repository: 'lsst/times-square-notebooks',
    repository_id: 512000005,
    repository_owner_id: 22144421,
    workflow: '.github/workflows/deploy.yaml',
    environment: 'production',
    ref: null,
    scopes: [],
    max_lifetime: 'PT2H',
    uid: null,
    gid: null,
    groups: null,
    enabled: true,
    created: '2026-11-20T13:30:00Z',
    created_by: 'vera',
    modified: '2026-11-20T13:30:00Z',
    modified_by: 'vera',
  },
];

/** The project the mock `github` token was minted for (`lsst-sqre/sqr-062`). */
const mockGitHubTokenProject = mockGitHubProjects[0];

/** Creation time of the mock `github` token: ten minutes ago. */
const mockGitHubTokenCreated = Math.floor(Date.now() / 1000) - 600;

/**
 * Mock tokens minted by GitHub Actions token exchange.
 *
 * One live `github` token for project 1 of {@link mockGitHubProjects}
 * (`lsst-sqre/sqr-062`), shaped as Gafaelfawr creates it when a workflow run
 * exchanges its OIDC ID token: owned by the project's bot user, with the
 * project's scopes, no name, service or parent, an expiration one maximum
 * lifetime (`PT1H`) after its creation, and the project's id in
 * `github_project_id`.
 */
export const mockGitHubTokens: TokenInfo[] = [
  {
    username: mockGitHubTokenProject.username,
    token_type: 'github',
    service: null,
    scopes: [...mockGitHubTokenProject.scopes].sort(),
    created: mockGitHubTokenCreated,
    expires: mockGitHubTokenCreated + 3600,
    token: 'Gh5qR2xWm8TfLpZ0aKc3Nv', // 22 chars
    token_name: null,
    last_used: mockGitHubTokenCreated + 120,
    parent: null,
    github_project_id: mockGitHubTokenProject.id,
  },
];

/**
 * Mock change history of {@link mockGitHubTokens}: the `create` entry
 * Gafaelfawr records when it mints each token, with the bot user as the
 * actor, the GitHub Actions runner's address, and the project's id.
 */
export const mockGitHubTokenHistory: TokenChangeHistoryEntry[] =
  mockGitHubTokens.map(
    (token): TokenChangeHistoryEntry => ({
      token: token.token,
      username: token.username,
      token_type: 'github',
      token_name: null,
      parent: null,
      scopes: token.scopes,
      service: null,
      expires: token.expires,
      actor: token.username,
      action: 'create',
      old_token_name: null,
      old_scopes: null,
      old_expires: null,
      ip_address: '198.51.100.7',
      event_time: token.created ?? mockGitHubTokenCreated,
      github_project_id: token.github_project_id,
    })
  );

/**
 * Mock GitHub project templates.
 *
 * `technote` is the template {@link mockGitHubProjects} 1 and 2 were
 * provisioned from, with the same workflow, scopes and lifetime, two owners
 * and a repository-name pattern. `times-square` has an environment and ref
 * constraint and no projects yet, and `legacy-docs` is disabled, carries
 * identity fields, and has no projects, so it can be deleted. Owner ids match
 * the `repository_owner_id` of the mock projects for the same owners.
 */
export const mockGitHubProjectTemplates: GitHubProjectTemplate[] = [
  {
    name: 'technote',
    description: 'Documentation builds for technotes created by Templatebot',
    owners: [
      { name: 'lsst-sqre', id: 21232254 },
      { name: 'lsst-dm', id: 3029853 },
    ],
    repository_pattern: '^[a-z]+-[0-9]{3,}$',
    workflow:
      'lsst-sqre/rubin-sphinx-technote-workflows/.github/workflows/ci.yaml',
    environment: null,
    ref: null,
    scopes: ['write:docverse', 'exec:linkcheck'],
    max_lifetime: 'PT1H',
    uid: null,
    gid: null,
    groups: null,
    enabled: true,
    created: '2026-09-01T15:00:00Z',
    created_by: 'rubin',
    modified: '2026-09-01T15:00:00Z',
    modified_by: 'rubin',
  },
  {
    name: 'times-square',
    description: 'Notebook deployments to Times Square',
    owners: [{ name: 'lsst', id: 22144421 }],
    repository_pattern: null,
    workflow: '.github/workflows/deploy.yaml',
    environment: 'production',
    ref: 'refs/heads/main',
    scopes: ['exec:notebook'],
    max_lifetime: 'PT30M',
    uid: null,
    gid: null,
    groups: null,
    enabled: true,
    created: '2026-11-18T10:00:00Z',
    created_by: 'vera',
    modified: '2026-11-19T08:30:00Z',
    modified_by: 'vera',
  },
  {
    name: 'legacy-docs',
    description: 'Replaced by the technote template',
    owners: [{ name: 'lsst-sqre', id: 21232254 }],
    repository_pattern: null,
    workflow: null,
    environment: null,
    ref: 'refs/tags/',
    scopes: ['write:docverse'],
    max_lifetime: 'PT15M',
    uid: 4200001,
    gid: 4200001,
    groups: [{ name: 'g_docs', id: 4200003 }],
    enabled: false,
    created: '2026-05-12T09:00:00Z',
    created_by: 'rubin',
    modified: '2026-09-01T15:05:00Z',
    modified_by: 'rubin',
  },
];
