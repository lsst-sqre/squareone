/**
 * TanStack Query options factories for Gafaelfawr queries.
 *
 * These factory functions return queryOptions objects that can be used
 * with useQuery or prefetched in server components.
 */
import {
  classifyError,
  defaultLogger,
  type Logger,
  type ReportContext,
  type ReportError,
  reportingQueryFn,
} from '@lsst-sqre/api-client-core';
import {
  infiniteQueryOptions,
  type QueryFunctionContext,
  queryOptions,
} from '@tanstack/react-query';

import {
  type AuthRequestInit,
  DEFAULT_GAFAELFAWR_URL,
  fetchAdminTokens,
  fetchGitHubProject,
  fetchGitHubProjects,
  fetchGitHubProjectTemplate,
  fetchGitHubProjectTemplates,
  fetchLoginInfo,
  fetchOidcClient,
  fetchOidcClients,
  fetchTokenChangeHistory,
  fetchTokenDetails,
  fetchTokenInfo,
  fetchUserInfo,
  fetchUserTokens,
  getEmptyUserInfo,
} from './client';
import { GafaelfawrError } from './errors';
import { gafaelfawrKeys } from './query-keys';
import type {
  GitHubProject,
  GitHubProjectTemplate,
  LoginInfo,
  OIDCClient,
  TokenInfo,
  UserInfo,
} from './schemas';
import type {
  AdminTokenFilters,
  AdminTokenListPage,
  GitHubProjectFilters,
  TokenHistoryFilters,
  TokenHistoryPage,
} from './types';

// Re-export Logger from api-client-core so existing
// `import { Logger } from '@lsst-sqre/gafaelfawr-client'` sites keep compiling.
export type { Logger };

/**
 * Configuration for the auth-related query options
 * ({@link userInfoQueryOptions}, {@link loginInfoQueryOptions}).
 */
export type AuthQueryConfig = {
  logger?: Logger;
  /**
   * Hook invoked for report-worthy failures (contract drift, 5xx, server-side
   * network errors). Injected by the app so this package stays Sentry-agnostic;
   * see `@lsst-sqre/api-client-core`'s `reportingQueryFn`. Expected auth
   * failures (401/403) never reach this hook.
   */
  reportError?: ReportError;
  /** Context (e.g. `{ site, package }`) forwarded to `reportError`. */
  context?: ReportContext;
  /**
   * Runtime override forwarded to `reportingQueryFn`: server-side, the
   * user-info / login-info / token-info request is aborted after a timeout, a
   * connection failure is retried once, and a network-level failure that
   * persists is report-worthy. Defaults to auto-detection.
   *
   * `true` also makes the user-info / login-info fetch `cache: 'no-store'`
   * (see {@link AuthQueryConfig.headers}).
   */
  isServer?: boolean;
  /**
   * Extra request headers for the user-info / login-info fetch. Server-side,
   * pass the incoming request's `cookie` header: Gafaelfawr's session is a
   * cookie, and `credentials: 'include'` sends nothing outside a browser.
   *
   * Whenever headers are forwarded, or `isServer` is `true`, the fetch is
   * `cache: 'no-store'` so a cookie-bearing response is never cached by Next's
   * fetch layer. Omit both in the browser, where the request is unchanged.
   * The OpenID Connect client queries ignore this option.
   */
  headers?: HeadersInit;
  /**
   * Forwarded to `reportingQueryFn`: a report-worthy failure (a timeout,
   * network error, 5xx or contract drift) makes the user-info / login-info /
   * scopes query fail, after it is logged and reported, instead of resolving
   * to its anonymous fallback. An expected 401 or 403 still resolves to the
   * fallback, as "not signed in".
   *
   * Set it for a server-side prefetch that is dehydrated into the page, so an
   * outage is never hydrated as "not signed in": the query is left out of the
   * dehydrated state and the browser fetches it itself. The OpenID Connect
   * client queries ignore this option.
   */
  rethrowReportWorthy?: boolean;
};

/**
 * Fetch options for the ambient auth queries, from their config.
 *
 * `undefined` in the browser (no forwarded headers, not `isServer`), so the
 * request stays exactly `{ credentials: 'include' }`. A server-side call, or
 * one forwarding headers, may carry a user's session cookie, so it is never
 * cached.
 */
function authRequestInit(
  options: AuthQueryConfig | undefined
): AuthRequestInit | undefined {
  const { headers, isServer } = options ?? {};
  if (headers === undefined && isServer !== true) {
    return undefined;
  }
  return headers === undefined
    ? { cache: 'no-store' }
    : { headers, cache: 'no-store' };
}

/**
 * `init` plus the abort signal `reportingQueryFn` passes a server-side attempt,
 * so a timed-out request is cancelled. Without a signal (in the browser),
 * `init` is returned unchanged.
 */
function withSignal(
  init: AuthRequestInit | undefined,
  signal: AbortSignal | undefined
): AuthRequestInit | undefined {
  return signal === undefined ? init : { ...init, signal };
}

// =============================================================================
// User Info Query
// =============================================================================

/**
 * Query options for fetching user info.
 *
 * Returns empty user info on error (graceful degradation for auth checks),
 * except that with `rethrowReportWorthy` only an expected failure (401/403)
 * does; an outage rejects.
 *
 * @param baseUrl - Gafaelfawr API base URL
 * @param options - Logging / error-reporting configuration, plus the forwarded
 *   `headers` of a server-side prefetch
 */
export const userInfoQueryOptions = (
  baseUrl: string = DEFAULT_GAFAELFAWR_URL,
  options?: AuthQueryConfig
) => {
  const logger = options?.logger ?? defaultLogger;
  const { reportError, context, isServer, rethrowReportWorthy } = options ?? {};
  const init = authRequestInit(options);

  return queryOptions<UserInfo>({
    queryKey: gafaelfawrKeys.userInfo(),
    // Delegate to the shared reporting wrapper: it fetches, returns empty user
    // info on any failure (so components keep checking `isLoggedIn` — an auth
    // 401/403 stays a quiet, expected "not logged in"), logs every failure, and
    // invokes the injected `reportError` for report-worthy ones only (ZodError
    // contract drift, 5xx, server-side network errors). This makes an API
    // outage distinguishable from a genuine not-logged-in state.
    queryFn: reportingQueryFn<UserInfo>({
      fetchFn: (signal) => fetchUserInfo(baseUrl, withSignal(init, signal)),
      fallback: getEmptyUserInfo(),
      logger,
      reportError,
      context,
      isServer,
      rethrowReportWorthy,
    }),
    staleTime: 30_000, // 30 seconds
    gcTime: 5 * 60_000, // 5 minutes
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
};

// =============================================================================
// Login Info Query
// =============================================================================

/**
 * Query options for fetching login info (CSRF token and scopes).
 *
 * Returns null on error, except that with `rethrowReportWorthy` only an
 * expected failure (401/403) does; an outage rejects.
 *
 * @param baseUrl - Gafaelfawr API base URL
 * @param options - Logging / error-reporting configuration, plus the forwarded
 *   `headers` of a server-side prefetch
 */
export const loginInfoQueryOptions = (
  baseUrl: string = DEFAULT_GAFAELFAWR_URL,
  options?: AuthQueryConfig
) => {
  const logger = options?.logger ?? defaultLogger;
  const { reportError, context, isServer, rethrowReportWorthy } = options ?? {};
  const init = authRequestInit(options);

  return queryOptions<LoginInfo | null>({
    queryKey: gafaelfawrKeys.loginInfo(),
    // Delegate to the shared reporting wrapper: it returns null on any failure
    // (an auth 401/403 stays a quiet, expected null login info), logs every
    // failure, and reports only report-worthy ones (ZodError contract drift,
    // 5xx, server-side network errors). A silently-null `csrfToken` from a
    // non-auth failure is thus now operator-visible in Sentry.
    queryFn: reportingQueryFn<LoginInfo | null>({
      fetchFn: (signal) => fetchLoginInfo(baseUrl, withSignal(init, signal)),
      fallback: null,
      logger,
      reportError,
      context,
      isServer,
      rethrowReportWorthy,
    }),
    staleTime: 30_000, // 30 seconds
    gcTime: 5 * 60_000, // 5 minutes
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
};

// =============================================================================
// User Scopes Query
// =============================================================================

/**
 * Where {@link userScopesQueryOptions} learns the user's scopes.
 *
 * - `'login-info'` (the default): from the login-info query, which the browser
 *   can always fetch (and a server forwarding the session cookie can too).
 *   Reading through the query client shares one `GET /auth/api/v1/login`
 *   with every login-info observer rather than making a second request.
 * - `'token-info'`: from `GET /auth/api/v1/token-info` for the token in the
 *   forwarded `authorization` header. This is the server-side source on a
 *   GafaelfawrIngress route, where the ingress strips the session cookie (so
 *   login info cannot be fetched) and instead delegates an internal token
 *   whose scopes are the user's own, restricted to those the ingress asked
 *   for.
 */
export type UserScopesSource = 'login-info' | 'token-info';

/** Configuration for {@link userScopesQueryOptions}. */
export type UserScopesQueryConfig = AuthQueryConfig & {
  source?: UserScopesSource;
};

/**
 * Query options for the signed-in user's scopes, `null` for an anonymous
 * visitor (or when they cannot be determined: every failure degrades to null,
 * logged and, when report-worthy, reported, as for login info; with
 * `rethrowReportWorthy`, a report-worthy failure rejects instead).
 *
 * The header gates services on these scopes, so they are kept apart from
 * login info: a server render can hydrate them from either source while the
 * browser keeps deriving them from login info, and the entry it hydrates
 * answers the first client render whichever source filled it.
 *
 * @param baseUrl - Gafaelfawr API base URL
 * @param options - The {@link UserScopesSource} plus logging / error-reporting
 *   configuration and the forwarded `headers` of a server-side prefetch
 */
export const userScopesQueryOptions = (
  baseUrl: string = DEFAULT_GAFAELFAWR_URL,
  options?: UserScopesQueryConfig
) => {
  const { source = 'login-info', ...authOptions } = options ?? {};

  const fromTokenInfo = (): (() => Promise<string[] | null>) => {
    const logger = authOptions.logger ?? defaultLogger;
    const { reportError, context, isServer, rethrowReportWorthy } = authOptions;
    const init = authRequestInit(authOptions);
    return reportingQueryFn<string[] | null>({
      fetchFn: async (signal) =>
        (await fetchTokenInfo(baseUrl, withSignal(init, signal))).scopes,
      fallback: null,
      logger,
      reportError,
      context,
      isServer,
      rethrowReportWorthy,
    });
  };

  // Login info already degrades to null (or, with `rethrowReportWorthy`,
  // rejects on an outage), logs, and reports through its own query function,
  // so this only lifts the scopes out of its answer.
  const fromLoginInfo = async ({
    client,
  }: QueryFunctionContext): Promise<string[] | null> => {
    const loginInfo = await client.fetchQuery(
      loginInfoQueryOptions(baseUrl, authOptions)
    );
    return loginInfo?.scopes ?? null;
  };

  return queryOptions<string[] | null>({
    queryKey: gafaelfawrKeys.userScopes(),
    queryFn: source === 'token-info' ? fromTokenInfo() : fromLoginInfo,
    staleTime: 30_000, // 30 seconds, as login info
    gcTime: 5 * 60_000, // 5 minutes
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
};

// =============================================================================
// Token List Query
// =============================================================================

/**
 * Query options for fetching a user's tokens.
 *
 * @param username - Username to fetch tokens for
 * @param baseUrl - Gafaelfawr API base URL
 */
export const userTokensQueryOptions = (
  username: string,
  baseUrl: string = DEFAULT_GAFAELFAWR_URL
) =>
  queryOptions<TokenInfo[]>({
    queryKey: gafaelfawrKeys.tokensList(username),
    queryFn: () => fetchUserTokens(username, baseUrl),
    enabled: !!username,
    staleTime: 10_000, // 10 seconds (matches SWR dedupingInterval)
    gcTime: 5 * 60_000, // 5 minutes
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

// =============================================================================
// Token Details Query
// =============================================================================

/**
 * Query options for fetching details of a specific token.
 *
 * @param username - Username who owns the token
 * @param tokenKey - 22-character token key
 * @param baseUrl - Gafaelfawr API base URL
 */
export const tokenDetailsQueryOptions = (
  username: string,
  tokenKey: string,
  baseUrl: string = DEFAULT_GAFAELFAWR_URL
) =>
  queryOptions<TokenInfo>({
    queryKey: gafaelfawrKeys.tokenDetail(username, tokenKey),
    queryFn: () => fetchTokenDetails(username, tokenKey, baseUrl),
    enabled: !!username && !!tokenKey,
    staleTime: 10_000, // 10 seconds
    gcTime: 5 * 60_000, // 5 minutes
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

// =============================================================================
// Token History Infinite Query
// =============================================================================

/**
 * Convert TokenHistoryFilters to a serializable object for query key.
 */
function filtersToKeyObject(
  filters: TokenHistoryFilters
): Record<string, unknown> {
  const result: Record<string, unknown> = {};

  if (filters.tokenType) result.tokenType = filters.tokenType;
  if (filters.token) result.token = filters.token;
  if (filters.since) result.since = filters.since.toISOString();
  if (filters.until) result.until = filters.until.toISOString();
  if (filters.ipAddress) result.ipAddress = filters.ipAddress;
  if (filters.limit) result.limit = filters.limit;

  return result;
}

/**
 * Infinite query options for fetching token change history with pagination.
 *
 * Uses cursor-based pagination from Link header.
 *
 * @param username - Username to fetch history for
 * @param filters - Filter options (excluding cursor which is handled by pagination)
 * @param baseUrl - Gafaelfawr API base URL
 */
export const tokenHistoryQueryOptions = (
  username: string,
  filters: Omit<TokenHistoryFilters, 'cursor'> = {},
  baseUrl: string = DEFAULT_GAFAELFAWR_URL
) =>
  infiniteQueryOptions({
    queryKey: gafaelfawrKeys.tokenHistoryList(
      username,
      filtersToKeyObject(filters)
    ),
    queryFn: ({ pageParam }): Promise<TokenHistoryPage> =>
      fetchTokenChangeHistory(
        username,
        { ...filters, cursor: pageParam },
        baseUrl
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage: TokenHistoryPage) => lastPage.nextCursor,
    enabled: !!username,
    staleTime: 10_000, // 10 seconds
    gcTime: 5 * 60_000, // 5 minutes
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

// =============================================================================
// OpenID Connect Client Queries
// =============================================================================

/**
 * Wrap a fetch so failures are logged and reported, then **rethrown**.
 *
 * {@link reportingQueryFn} degrades to a fallback value, which is right for the
 * ambient auth queries but wrong for the admin queries: the OIDC admin UI has
 * to tell "no OIDC server in this environment" from "you lack `admin:oidc`"
 * from "the request failed", and the token listing likewise tells a 403 from a
 * Gafaelfawr without the endpoint, so the error has to reach the component.
 * This keeps the same classification and `reportError` path — only the
 * swallowing differs.
 */
function reportingThrowingQueryFn<T>(options: {
  fetchFn: () => Promise<T>;
  logger?: Logger;
  reportError?: ReportError;
  context?: ReportContext;
  isServer?: boolean;
}): () => Promise<T> {
  const {
    fetchFn,
    logger = defaultLogger,
    reportError,
    context = {},
    isServer,
  } = options;

  return async (): Promise<T> => {
    try {
      return await fetchFn();
    } catch (err) {
      logger.error({ err, ...context }, 'API query failed');
      if (classifyError(err, { isServer }) === 'report-worthy') {
        reportError?.(err, context);
      }
      throw err;
    }
  };
}

/**
 * Retry policy for the admin queries (OIDC clients, the token listing).
 *
 * A 4xx here is an answer, not a blip: 403 means the caller lacks the admin
 * scope, 404 means either no OIDC server or no such client, 405 means a
 * Gafaelfawr without the token listing, and 422 a bad filter or stale cursor.
 * Retrying those only delays the UI's empty/error state, so only 5xx and
 * network-level failures are retried.
 */
function retryUnlessClientError(failureCount: number, error: Error): boolean {
  const status =
    error instanceof GafaelfawrError ? error.statusCode : undefined;
  if (status !== undefined && status >= 400 && status < 500) {
    return false;
  }
  return failureCount < 3;
}

/**
 * Query options for listing a deployment's OpenID Connect clients.
 *
 * Unlike the auth queries, failures reject rather than degrading to an empty
 * list — the caller distinguishes `OidcNotConfiguredError` (render the
 * "not enabled here" state) from a 403 or a transport failure.
 *
 * @param baseUrl - Gafaelfawr API base URL
 * @param options - Logging / error-reporting configuration
 */
export const oidcClientsQueryOptions = (
  baseUrl: string = DEFAULT_GAFAELFAWR_URL,
  options?: AuthQueryConfig
) => {
  const { logger, reportError, context, isServer } = options ?? {};

  return queryOptions<OIDCClient[]>({
    queryKey: gafaelfawrKeys.oidcClients(baseUrl),
    queryFn: reportingThrowingQueryFn<OIDCClient[]>({
      fetchFn: () => fetchOidcClients(baseUrl),
      logger,
      reportError,
      context,
      isServer,
    }),
    retry: retryUnlessClientError,
    staleTime: 10_000, // 10 seconds
    gcTime: 5 * 60_000, // 5 minutes
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
};

/**
 * Configuration for the single-client query, adding a caller-controlled pause
 * to the shared logging / error-reporting options.
 */
export type OidcClientQueryConfig = AuthQueryConfig & {
  /**
   * Extra gate on fetching, ANDed with the built-in "a client id is known"
   * check. This is the way to pause the query — while a delete of this client
   * is in flight, say — because it leaves the client id, and therefore the
   * query key, alone: the cached client survives the pause and stays on
   * screen. Blanking the id instead would move the query to a different key
   * and lose it. Defaults to enabled.
   */
  enabled?: boolean;
};

/**
 * Query options for one OpenID Connect client.
 *
 * Disabled until a client id is known, so a detail page can call it before its
 * route params resolve, and pausable through `options.enabled` without
 * disturbing the cache entry.
 *
 * @param clientId - Server-assigned client identifier
 * @param baseUrl - Gafaelfawr API base URL
 * @param options - Logging / error-reporting configuration, plus an optional
 *   `enabled` gate
 */
export const oidcClientQueryOptions = (
  clientId: string,
  baseUrl: string = DEFAULT_GAFAELFAWR_URL,
  options?: OidcClientQueryConfig
) => {
  const {
    logger,
    reportError,
    context,
    isServer,
    enabled = true,
  } = options ?? {};

  return queryOptions<OIDCClient>({
    queryKey: gafaelfawrKeys.oidcClient(baseUrl, clientId),
    queryFn: reportingThrowingQueryFn<OIDCClient>({
      fetchFn: () => fetchOidcClient(clientId, baseUrl),
      logger,
      reportError,
      context,
      isServer,
    }),
    enabled: !!clientId && enabled,
    retry: retryUnlessClientError,
    staleTime: 10_000, // 10 seconds
    gcTime: 5 * 60_000, // 5 minutes
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
};

// =============================================================================
// GitHub Project Queries
// =============================================================================

/**
 * Query options for listing GitHub projects.
 *
 * The response is the whole matching list (the API has no pagination), so
 * this is a plain query, not an infinite one. Like the OIDC client list,
 * failures are logged, reported when report-worthy, and rethrown rather than
 * degrading to an empty list: the caller tells a 404 (GitHub Actions token
 * exchange not configured here) from a 403 (no `admin:token`) from a
 * transient failure. Client errors are not retried.
 *
 * @param filters - Optional exact-match filters, part of the query key
 * @param baseUrl - Gafaelfawr API base URL
 * @param options - Logging / error-reporting configuration
 */
export const githubProjectsQueryOptions = (
  filters: GitHubProjectFilters = {},
  baseUrl: string = DEFAULT_GAFAELFAWR_URL,
  options?: AuthQueryConfig
) => {
  const { logger, reportError, context, isServer } = options ?? {};

  return queryOptions<GitHubProject[]>({
    queryKey: gafaelfawrKeys.githubProjectsList(baseUrl, filters),
    queryFn: reportingThrowingQueryFn<GitHubProject[]>({
      fetchFn: () => fetchGitHubProjects(filters, baseUrl),
      logger,
      reportError,
      context,
      isServer,
    }),
    retry: retryUnlessClientError,
    staleTime: 10_000, // 10 seconds
    gcTime: 5 * 60_000, // 5 minutes
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
};

/**
 * Configuration for the single-project query: the shared logging /
 * error-reporting options plus a caller-controlled pause, as for
 * {@link OidcClientQueryConfig}.
 */
export type GitHubProjectQueryConfig = AuthQueryConfig & {
  /**
   * Extra gate on fetching, ANDed with the built-in "a valid project id is
   * known" check. Pausing this way (while a delete of the project is in
   * flight, say) keeps the query key, and so the cached project, intact.
   * Defaults to enabled.
   */
  enabled?: boolean;
};

/**
 * Whether `projectId` can name a project: Gafaelfawr's ids are positive
 * integers, so an id parsed from a malformed route parameter (`NaN`, `0`,
 * `1.5`) never triggers a request.
 */
function isProjectId(projectId: number | undefined): projectId is number {
  return Number.isSafeInteger(projectId) && (projectId as number) > 0;
}

/**
 * Query options for one GitHub project.
 *
 * Disabled until a valid project id is known, so a detail page can call it
 * before its route params resolve (it should present an id that is not a
 * positive integer as not found itself), and pausable through
 * `options.enabled` without disturbing the cache entry.
 *
 * @param projectId - Gafaelfawr's numeric project id
 * @param baseUrl - Gafaelfawr API base URL
 * @param options - Logging / error-reporting configuration, plus an optional
 *   `enabled` gate
 */
export const githubProjectQueryOptions = (
  projectId: number | undefined,
  baseUrl: string = DEFAULT_GAFAELFAWR_URL,
  options?: GitHubProjectQueryConfig
) => {
  const {
    logger,
    reportError,
    context,
    isServer,
    enabled = true,
  } = options ?? {};
  // A disabled query still needs a key; 0 is never a real project id.
  const id = projectId ?? 0;

  return queryOptions<GitHubProject>({
    queryKey: gafaelfawrKeys.githubProject(baseUrl, id),
    queryFn: reportingThrowingQueryFn<GitHubProject>({
      fetchFn: () => fetchGitHubProject(id, baseUrl),
      logger,
      reportError,
      context,
      isServer,
    }),
    enabled: isProjectId(projectId) && enabled,
    retry: retryUnlessClientError,
    staleTime: 10_000, // 10 seconds
    gcTime: 5 * 60_000, // 5 minutes
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
};

// =============================================================================
// GitHub Project Template Queries
// =============================================================================

/**
 * Query options for listing GitHub project templates.
 *
 * The whole list in one plain query (the API has no pagination or filters).
 * As with {@link githubProjectsQueryOptions}, failures are logged, reported
 * when report-worthy, and rethrown, so the caller can tell a 404 (token
 * exchange not configured here) from a 403 from a transient failure, and
 * client errors are not retried.
 *
 * @param baseUrl - Gafaelfawr API base URL
 * @param options - Logging / error-reporting configuration
 */
export const githubProjectTemplatesQueryOptions = (
  baseUrl: string = DEFAULT_GAFAELFAWR_URL,
  options?: AuthQueryConfig
) => {
  const { logger, reportError, context, isServer } = options ?? {};

  return queryOptions<GitHubProjectTemplate[]>({
    queryKey: gafaelfawrKeys.githubProjectTemplates(baseUrl),
    queryFn: reportingThrowingQueryFn<GitHubProjectTemplate[]>({
      fetchFn: () => fetchGitHubProjectTemplates(baseUrl),
      logger,
      reportError,
      context,
      isServer,
    }),
    retry: retryUnlessClientError,
    staleTime: 10_000, // 10 seconds
    gcTime: 5 * 60_000, // 5 minutes
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
};

/**
 * Configuration for the single-template query: the shared logging /
 * error-reporting options plus a caller-controlled pause, as for
 * {@link GitHubProjectQueryConfig}.
 */
export type GitHubProjectTemplateQueryConfig = AuthQueryConfig & {
  /**
   * Extra gate on fetching, ANDed with the built-in "a template name is
   * known" check. Pausing this way (while a delete of the template is in
   * flight, say) keeps the query key, and so the cached template, intact.
   * Defaults to enabled.
   */
  enabled?: boolean;
};

/**
 * Query options for one GitHub project template.
 *
 * Disabled until a template name is known, so a detail page can call it
 * before its route params resolve, and pausable through `options.enabled`
 * without disturbing the cache entry.
 *
 * @param name - The template's name (its key)
 * @param baseUrl - Gafaelfawr API base URL
 * @param options - Logging / error-reporting configuration, plus an optional
 *   `enabled` gate
 */
export const githubProjectTemplateQueryOptions = (
  name: string | undefined,
  baseUrl: string = DEFAULT_GAFAELFAWR_URL,
  options?: GitHubProjectTemplateQueryConfig
) => {
  const {
    logger,
    reportError,
    context,
    isServer,
    enabled = true,
  } = options ?? {};
  const templateName = name ?? '';

  return queryOptions<GitHubProjectTemplate>({
    queryKey: gafaelfawrKeys.githubProjectTemplate(baseUrl, templateName),
    queryFn: reportingThrowingQueryFn<GitHubProjectTemplate>({
      fetchFn: () => fetchGitHubProjectTemplate(templateName, baseUrl),
      logger,
      reportError,
      context,
      isServer,
    }),
    enabled: templateName !== '' && enabled,
    retry: retryUnlessClientError,
    staleTime: 10_000, // 10 seconds
    gcTime: 5 * 60_000, // 5 minutes
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
};

// =============================================================================
// Admin Token List Infinite Query
// =============================================================================

/**
 * Infinite query options for listing tokens across all users.
 *
 * Pages through `GET {base}/tokens` with the cursor from each page's `Link`
 * header. Like the OIDC client queries, failures are logged, reported when
 * report-worthy, and rethrown rather than degrading to an empty list, because
 * the caller must tell a 403 (no `admin:token`), a 405 / 404 (a Gafaelfawr
 * without the endpoint), and a transient failure apart. Client errors are not
 * retried.
 *
 * @param filters - Listing filters; the cursor is handled by pagination
 * @param baseUrl - Gafaelfawr API base URL
 * @param options - Logging / error-reporting configuration
 */
export const adminTokensQueryOptions = (
  filters: AdminTokenFilters = {},
  baseUrl: string = DEFAULT_GAFAELFAWR_URL,
  options?: AuthQueryConfig
) => {
  const { logger, reportError, context, isServer } = options ?? {};

  return infiniteQueryOptions({
    queryKey: gafaelfawrKeys.adminTokensList(baseUrl, filters),
    queryFn: ({ pageParam }): Promise<AdminTokenListPage> =>
      reportingThrowingQueryFn<AdminTokenListPage>({
        fetchFn: () =>
          fetchAdminTokens({ ...filters, cursor: pageParam }, baseUrl),
        logger,
        reportError,
        context,
        isServer,
      })(),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage: AdminTokenListPage) => lastPage.nextCursor,
    retry: retryUnlessClientError,
    staleTime: 10_000, // 10 seconds
    gcTime: 5 * 60_000, // 5 minutes
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
};
