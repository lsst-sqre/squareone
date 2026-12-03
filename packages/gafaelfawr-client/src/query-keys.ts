/**
 * TanStack Query key factory for Gafaelfawr queries.
 *
 * Provides a hierarchical key structure for cache management:
 * - ['gafaelfawr'] - Root key for all Gafaelfawr data
 * - ['gafaelfawr', 'user-info'] - User info query
 * - ['gafaelfawr', 'tokens', 'list', username] - Token list for user
 * - etc.
 */
import type { AdminTokenFilters, GitHubProjectFilters } from './types';

/**
 * Query key factory for Gafaelfawr queries.
 *
 * Usage:
 * ```ts
 * // Invalidate all Gafaelfawr data
 * queryClient.invalidateQueries({ queryKey: gafaelfawrKeys.all });
 *
 * // Invalidate all token data
 * queryClient.invalidateQueries({ queryKey: gafaelfawrKeys.tokens() });
 *
 * // Invalidate specific user's tokens
 * queryClient.invalidateQueries({ queryKey: gafaelfawrKeys.tokensList('testuser') });
 * ```
 */
export const gafaelfawrKeys = {
  /** Root key for all Gafaelfawr data */
  all: ['gafaelfawr'] as const,

  /** User info query key */
  userInfo: () => [...gafaelfawrKeys.all, 'user-info'] as const,

  /** Login info (CSRF) query key */
  loginInfo: () => [...gafaelfawrKeys.all, 'login-info'] as const,

  /**
   * The signed-in user's scopes.
   *
   * A sibling of {@link gafaelfawrKeys.loginInfo} rather than a view of it:
   * the browser derives the scopes from login info, but on a GafaelfawrIngress
   * route the server learns them from the delegated token (`token-info`) and
   * cannot fetch login info at all, so the two must hydrate independently.
   */
  userScopes: () => [...gafaelfawrKeys.all, 'user-scopes'] as const,

  /** Root key for all token data */
  tokens: () => [...gafaelfawrKeys.all, 'tokens'] as const,

  /** Token list for a specific user */
  tokensList: (username: string) =>
    [...gafaelfawrKeys.tokens(), 'list', username] as const,

  /** Token detail for a specific token */
  tokenDetail: (username: string, tokenKey: string) =>
    [...gafaelfawrKeys.tokens(), 'detail', username, tokenKey] as const,

  /**
   * Root key for every admin token listing (tokens across all users).
   *
   * Nested under {@link gafaelfawrKeys.tokens}, so invalidating all token data
   * also refreshes the listings; invalidate this key to refresh every listing
   * at once, whatever its filters, after a token is created or deleted.
   */
  adminTokens: () => [...gafaelfawrKeys.tokens(), 'admin'] as const,

  /**
   * One admin token listing.
   *
   * The base URL is part of the key because it is resolved at runtime from
   * repertoire service discovery, and the filters because each combination is
   * a separate paginated result set.
   */
  adminTokensList: (baseUrl: string, filters: AdminTokenFilters) =>
    [...gafaelfawrKeys.adminTokens(), baseUrl, filters] as const,

  /** Root key for token history data */
  tokenHistory: () => [...gafaelfawrKeys.all, 'token-history'] as const,

  /**
   * Token history list for a user with optional filters.
   *
   * The filters object is included in the key to ensure different
   * filter combinations are cached separately.
   */
  tokenHistoryList: (username: string, filters?: Record<string, unknown>) =>
    [...gafaelfawrKeys.tokenHistory(), username, filters ?? {}] as const,

  /**
   * OpenID Connect client list for one Gafaelfawr deployment.
   *
   * The base URL is part of the key because it is resolved at runtime from
   * repertoire service discovery: two deployments' client lists must not share
   * a cache entry.
   */
  oidcClients: (baseUrl: string) =>
    [...gafaelfawrKeys.all, 'oidc-clients', baseUrl] as const,

  /**
   * A single OpenID Connect client.
   *
   * A sibling of {@link gafaelfawrKeys.oidcClients}, not a child, so
   * invalidating the list does not implicitly invalidate every detail entry —
   * the mutations name both keys explicitly instead.
   */
  oidcClient: (baseUrl: string, clientId: string) =>
    [...gafaelfawrKeys.all, 'oidc-client', baseUrl, clientId] as const,

  /** Root key for all GitHub Actions token exchange data */
  github: () => [...gafaelfawrKeys.all, 'github'] as const,

  /**
   * Every GitHub project listing of one Gafaelfawr deployment, whatever its
   * filters.
   *
   * Invalidate this key after a project is created, changed or deleted: the
   * project may belong in any filtered listing.
   */
  githubProjects: (baseUrl: string) =>
    [...gafaelfawrKeys.github(), 'projects', baseUrl] as const,

  /**
   * One GitHub project listing.
   *
   * Empty filters are dropped, so `{}` and `{ repository: '' }` share an
   * entry, as they make the same request.
   */
  githubProjectsList: (baseUrl: string, filters: GitHubProjectFilters) =>
    [
      ...gafaelfawrKeys.githubProjects(baseUrl),
      nonEmptyFilters(filters),
    ] as const,

  /**
   * A single GitHub project.
   *
   * A sibling of {@link gafaelfawrKeys.githubProjects}, not a child, as with
   * the OIDC client keys: the mutations name the detail key explicitly.
   */
  githubProject: (baseUrl: string, projectId: number) =>
    [...gafaelfawrKeys.github(), 'project', baseUrl, projectId] as const,

  /**
   * The GitHub project template listing of one Gafaelfawr deployment.
   *
   * The API takes no filters, so this is the listing's own key. Invalidate it
   * after a template is created, changed or deleted.
   */
  githubProjectTemplates: (baseUrl: string) =>
    [...gafaelfawrKeys.github(), 'project-templates', baseUrl] as const,

  /**
   * A single GitHub project template, keyed by its name.
   *
   * A sibling of {@link gafaelfawrKeys.githubProjectTemplates}, not a child,
   * as with the project keys: the mutations name the detail key explicitly.
   */
  githubProjectTemplate: (baseUrl: string, name: string) =>
    [...gafaelfawrKeys.github(), 'project-template', baseUrl, name] as const,
};

/** `filters` without the unset or empty-string entries. */
function nonEmptyFilters(filters: GitHubProjectFilters): GitHubProjectFilters {
  return Object.fromEntries(
    Object.entries(filters).filter(
      ([, value]) => value !== undefined && value !== ''
    )
  );
}

/**
 * Type helper for query key types.
 * Useful for typing queryKey parameters in custom hooks.
 */
export type GafaelfawrQueryKeys = typeof gafaelfawrKeys;
