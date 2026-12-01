/**
 * Gafaelfawr API client functions.
 *
 * All functions accept a baseUrl parameter that should be obtained from
 * repertoire service discovery (e.g., 'https://data.lsst.cloud/auth/api/v1').
 */
import { z } from 'zod';

import {
  formatValidationError,
  GafaelfawrError,
  OidcNotConfiguredError,
} from './errors';
import {
  type AdminTokenRequest,
  type CreateTokenRequest,
  type CreateTokenResponse,
  CreateTokenResponseSchema,
  ErrorResponseSchema,
  type GitHubProject,
  type GitHubProjectCreate,
  type GitHubProjectProvision,
  GitHubProjectSchema,
  type GitHubProjectTemplate,
  type GitHubProjectTemplateCreate,
  GitHubProjectTemplateSchema,
  type GitHubProjectTemplateUpdate,
  type GitHubProjectUpdate,
  type LoginInfo,
  LoginInfoSchema,
  type OIDCClient,
  OIDCClientSchema,
  type OIDCClientUpdate,
  type OIDCClientWithSecret,
  OIDCClientWithSecretSchema,
  type TokenChangeHistoryEntry,
  TokenChangeHistoryEntrySchema,
  type TokenInfo,
  TokenInfoSchema,
  type UserInfo,
  UserInfoSchema,
} from './schemas';
import type {
  AdminTokenFilters,
  AdminTokenListPage,
  GitHubProjectFilters,
  GitHubProjectProvisionResult,
  TokenHistoryFilters,
  TokenHistoryPage,
} from './types';

// =============================================================================
// Ambient auth request options
// =============================================================================

/**
 * Extra fetch options for the ambient auth fetchers ({@link fetchUserInfo},
 * {@link fetchLoginInfo}, {@link fetchTokenInfo}), merged over their default
 * `credentials: 'include'`.
 *
 * `credentials: 'include'` only means something in a browser: from a server
 * component it sends no cookie. A server-side caller forwards the incoming
 * request's `cookie` header through `headers` (or, on a GafaelfawrIngress
 * route, presents the delegated token as a bearer `authorization` header), and
 * passes `cache: 'no-store'` so the credential-bearing response is never
 * cached by Next's fetch layer. A `signal` aborts the request, e.g. when a
 * server-side query times out.
 */
export type AuthRequestInit = Pick<RequestInit, 'headers' | 'cache' | 'signal'>;

// =============================================================================
// User Info
// =============================================================================

/**
 * Fetch current user information.
 *
 * @param baseUrl - Gafaelfawr API base URL (e.g., '/auth/api/v1')
 * @param init - Extra fetch options, e.g. a forwarded `cookie` header for a
 *   server-side call. Omitted in the browser.
 * @returns User information if authenticated
 * @throws GafaelfawrError if request fails or user is not authenticated
 */
export async function fetchUserInfo(
  baseUrl: string,
  init?: AuthRequestInit
): Promise<UserInfo> {
  const url = `${normalizeUrl(baseUrl)}/user-info`;

  const response = await fetch(url, {
    credentials: 'include',
    ...init,
  });

  if (!response.ok) {
    throw new GafaelfawrError(
      `Failed to fetch user info: ${response.status} ${response.statusText}`,
      response.status
    );
  }

  const data = await response.json();
  return UserInfoSchema.parse(data);
}

/**
 * Get empty user info structure for error fallback.
 */
export function getEmptyUserInfo(): UserInfo {
  return {
    username: '',
    name: null,
    email: null,
    uid: null,
    gid: null,
    groups: [],
    quota: null,
  };
}

// =============================================================================
// Login Info
// =============================================================================

/**
 * Fetch login information including CSRF token and available scopes.
 *
 * @param baseUrl - Gafaelfawr API base URL
 * @param init - Extra fetch options, e.g. a forwarded `cookie` header for a
 *   server-side call. Omitted in the browser.
 * @returns Login info with CSRF token
 * @throws GafaelfawrError if request fails
 */
export async function fetchLoginInfo(
  baseUrl: string,
  init?: AuthRequestInit
): Promise<LoginInfo> {
  const url = `${normalizeUrl(baseUrl)}/login`;

  const response = await fetch(url, {
    credentials: 'include',
    ...init,
  });

  if (!response.ok) {
    throw new GafaelfawrError(
      `Failed to fetch login info: ${response.status} ${response.statusText}`,
      response.status
    );
  }

  const data = await response.json();
  return LoginInfoSchema.parse(data);
}

// =============================================================================
// Token Info
// =============================================================================

/**
 * Fetch metadata about the token authenticating the request.
 *
 * Gafaelfawr answers for whatever token the request carries, so this is how a
 * server-side caller learns the scopes of a delegated internal token (the
 * `X-Auth-Request-Token` a GafaelfawrIngress sends the backend): present it as
 * `Authorization: Bearer <token>` through `init.headers`. Unlike
 * {@link fetchLoginInfo}, this endpoint accepts bearer tokens, not only the
 * session cookie.
 *
 * @param baseUrl - Gafaelfawr API base URL
 * @param init - Extra fetch options, e.g. a bearer `authorization` header for
 *   a server-side call. Omitted in the browser, where the session cookie
 *   authenticates.
 * @returns The authenticating token's metadata, including its scopes
 * @throws GafaelfawrError if the request fails or the token is not valid
 */
export async function fetchTokenInfo(
  baseUrl: string,
  init?: AuthRequestInit
): Promise<TokenInfo> {
  const url = `${normalizeUrl(baseUrl)}/token-info`;

  const response = await fetch(url, {
    credentials: 'include',
    ...init,
  });

  if (!response.ok) {
    throw new GafaelfawrError(
      `Failed to fetch token info: ${response.status} ${response.statusText}`,
      response.status
    );
  }

  const data = await response.json();
  return TokenInfoSchema.parse(data);
}

// =============================================================================
// Token List
// =============================================================================

/**
 * Fetch all tokens for a user.
 *
 * @param username - Username to fetch tokens for
 * @param baseUrl - Gafaelfawr API base URL
 * @returns Array of token info
 * @throws GafaelfawrError if request fails
 */
export async function fetchUserTokens(
  username: string,
  baseUrl: string
): Promise<TokenInfo[]> {
  const url = `${normalizeUrl(baseUrl)}/users/${encodeURIComponent(username)}/tokens`;

  const response = await fetch(url, {
    credentials: 'include',
  });

  if (!response.ok) {
    throw new GafaelfawrError(
      `Failed to fetch tokens: ${response.status} ${response.statusText}`,
      response.status
    );
  }

  const data = await response.json();
  return z.array(TokenInfoSchema).parse(data);
}

// =============================================================================
// Token Details
// =============================================================================

/**
 * Fetch details for a specific token.
 *
 * @param username - Username who owns the token
 * @param tokenKey - 22-character token key
 * @param baseUrl - Gafaelfawr API base URL
 * @returns Token details
 * @throws GafaelfawrError if request fails or token not found
 */
export async function fetchTokenDetails(
  username: string,
  tokenKey: string,
  baseUrl: string
): Promise<TokenInfo> {
  const url = `${normalizeUrl(baseUrl)}/users/${encodeURIComponent(username)}/tokens/${encodeURIComponent(tokenKey)}`;

  const response = await fetch(url, {
    credentials: 'include',
  });

  if (!response.ok) {
    throw new GafaelfawrError(
      `Failed to fetch token details: ${response.status} ${response.statusText}`,
      response.status
    );
  }

  const data = await response.json();
  return TokenInfoSchema.parse(data);
}

// =============================================================================
// Token History
// =============================================================================

/**
 * Parse cursor from Link header (RFC 5988).
 *
 * @param linkHeader - Link header value
 * @returns Cursor string or null if not found
 */
function parseCursorFromLink(linkHeader: string | null): string | null {
  if (!linkHeader) return null;

  // Look for rel="next" link and extract cursor parameter
  const nextMatch = linkHeader.match(
    /<[^>]*[?&]cursor=([^>&]+)[^>]*>;\s*rel="next"/
  );
  if (nextMatch) {
    return decodeURIComponent(nextMatch[1]);
  }

  return null;
}

/**
 * Read the pagination info Gafaelfawr sends with a limited or cursored
 * listing: the next page's cursor from the `Link` header and the total number
 * of matching entries from `X-Total-Count`.
 *
 * @param headers - Response headers
 * @returns The next cursor (`null` on the last page) and the total count
 *   (`null` when the header is absent)
 */
function parsePaginationHeaders(headers: Headers): {
  nextCursor: string | null;
  totalCount: number | null;
} {
  const totalCountHeader = headers.get('X-Total-Count');
  return {
    nextCursor: parseCursorFromLink(headers.get('Link')),
    totalCount: totalCountHeader ? parseInt(totalCountHeader, 10) : null,
  };
}

/**
 * Fetch token change history with pagination.
 *
 * @param username - Username to fetch history for
 * @param filters - Filter options
 * @param baseUrl - Gafaelfawr API base URL
 * @returns Page of history entries with pagination info
 * @throws GafaelfawrError if request fails
 */
export async function fetchTokenChangeHistory(
  username: string,
  filters: TokenHistoryFilters,
  baseUrl: string
): Promise<TokenHistoryPage> {
  const params = new URLSearchParams();

  if (filters.tokenType) {
    params.set('token_type', filters.tokenType);
  }
  if (filters.token) {
    params.set('key', filters.token);
  }
  if (filters.since) {
    params.set('since', filters.since.toISOString());
  }
  if (filters.until) {
    params.set('until', filters.until.toISOString());
  }
  if (filters.ipAddress) {
    params.set('ip_address', filters.ipAddress);
  }
  if (filters.limit) {
    params.set('limit', String(filters.limit));
  }
  if (filters.cursor) {
    params.set('cursor', filters.cursor);
  }

  const queryString = params.toString();
  const url = `${normalizeUrl(baseUrl)}/users/${encodeURIComponent(username)}/token-change-history${queryString ? `?${queryString}` : ''}`;

  const response = await fetch(url, {
    credentials: 'include',
  });

  if (!response.ok) {
    throw new GafaelfawrError(
      `Failed to fetch token history: ${response.status} ${response.statusText}`,
      response.status
    );
  }

  const data = await response.json();
  const entries = z.array(TokenChangeHistoryEntrySchema).parse(data);

  // Normalize entries - ensure optional fields that may be omitted are set to null
  const normalizedEntries: TokenChangeHistoryEntry[] = entries.map((entry) => ({
    ...entry,
    token_name: entry.token_name ?? null,
    parent: entry.parent ?? null,
    service: entry.service ?? null,
    expires: entry.expires ?? null,
    old_token_name: entry.old_token_name ?? null,
    old_scopes: entry.old_scopes ?? null,
    old_expires: entry.old_expires ?? null,
    ip_address: entry.ip_address ?? null,
    github_project_id: entry.github_project_id ?? null,
  }));

  return {
    entries: normalizedEntries,
    ...parsePaginationHeaders(response.headers),
  };
}

// =============================================================================
// Admin Token List
// =============================================================================

/**
 * Page size {@link fetchAdminTokens} requests when the filters set no
 * `limit`.
 */
const DEFAULT_ADMIN_TOKENS_LIMIT = 50;

/**
 * List tokens across all users through the admin endpoint.
 *
 * Calls `GET {base}/tokens`, which requires the `admin:token` scope. The
 * request always carries a `limit` (the filters' own, or a default page size)
 * because Gafaelfawr only sends the `Link` and `X-Total-Count` pagination
 * headers when a `limit` or `cursor` is given.
 *
 * @param filters - Listing filters, plus the `cursor` of the page to fetch
 *   (omitted or `null` for the first page)
 * @param baseUrl - Gafaelfawr API base URL
 * @returns One page of tokens with its pagination info
 * @throws GafaelfawrError if the request fails, carrying the HTTP status and
 *   Gafaelfawr's error message when the body is an `ErrorModel` (403 without
 *   `admin:token`, 405 from a Gafaelfawr without the endpoint, 422 for
 *   conflicting filters or a stale cursor)
 */
export async function fetchAdminTokens(
  filters: AdminTokenFilters & { cursor?: string | null },
  baseUrl: string
): Promise<AdminTokenListPage> {
  const params = new URLSearchParams();

  if (filters.tokenType) {
    params.set('token_type', filters.tokenType);
  }
  if (filters.username) {
    params.set('username', filters.username);
  } else if (filters.usernamePrefix) {
    params.set('username_prefix', filters.usernamePrefix);
  }
  for (const scope of filters.scopes ?? []) {
    params.append('scope', scope);
  }
  if (filters.sort) {
    params.set('sort', filters.sort);
  }
  if (filters.order) {
    params.set('order', filters.order);
  }
  params.set('limit', String(filters.limit ?? DEFAULT_ADMIN_TOKENS_LIMIT));
  if (filters.cursor) {
    params.set('cursor', filters.cursor);
  }

  const url = `${normalizeUrl(baseUrl)}/tokens?${params.toString()}`;

  const response = await fetch(url, {
    credentials: 'include',
  });

  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Failed to list tokens: ${response.status} ${response.statusText}`
    );
    throw new GafaelfawrError(message, response.status);
  }

  const data = await response.json();
  return {
    tokens: z.array(TokenInfoSchema).parse(data),
    ...parsePaginationHeaders(response.headers),
  };
}

// =============================================================================
// Token Creation
// =============================================================================

/**
 * Create a new user token.
 *
 * @param username - Username to create token for
 * @param request - Token creation parameters
 * @param csrfToken - CSRF token from login info
 * @param baseUrl - Gafaelfawr API base URL
 * @returns Created token response (includes full token string)
 * @throws GafaelfawrError if request fails
 */
export async function createToken(
  username: string,
  request: CreateTokenRequest,
  csrfToken: string,
  baseUrl: string
): Promise<CreateTokenResponse> {
  const url = `${normalizeUrl(baseUrl)}/users/${encodeURIComponent(username)}/tokens`;

  const response = await fetch(url, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'x-csrf-token': csrfToken,
    },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    // Try to parse error response for detailed message
    let errorMessage = `Failed to create token: ${response.status} ${response.statusText}`;
    try {
      const errorData = await response.json();
      const parsed = ErrorResponseSchema.safeParse(errorData);
      if (parsed.success) {
        errorMessage = formatValidationError(parsed.data.detail);
      }
    } catch {
      // Ignore JSON parse errors, use default message
    }

    throw new GafaelfawrError(errorMessage, response.status);
  }

  const data = await response.json();
  return CreateTokenResponseSchema.parse(data);
}

/**
 * Create a new service token via the admin endpoint.
 *
 * Unlike {@link createToken}, this targets the admin endpoint
 * `POST {base}/tokens` (not the per-user
 * `POST {base}/users/{username}/tokens` route) and carries the target bot
 * username in the request body. It requires the `admin:token` scope on the
 * caller's session.
 *
 * @param request - Admin service-token creation parameters (includes the
 *                   target bot username and `token_type: "service"`)
 * @param csrfToken - CSRF token from login info
 * @param baseUrl - Gafaelfawr API base URL
 * @returns Created token response (includes full token string)
 * @throws GafaelfawrError if request fails
 */
export async function createServiceToken(
  request: AdminTokenRequest,
  csrfToken: string,
  baseUrl: string
): Promise<CreateTokenResponse> {
  const url = `${normalizeUrl(baseUrl)}/tokens`;

  const response = await fetch(url, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'x-csrf-token': csrfToken,
    },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    // Try to parse error response for detailed message
    let errorMessage = `Failed to create service token: ${response.status} ${response.statusText}`;
    try {
      const errorData = await response.json();
      const parsed = ErrorResponseSchema.safeParse(errorData);
      if (parsed.success) {
        errorMessage = formatValidationError(parsed.data.detail);
      }
    } catch {
      // Ignore JSON parse errors, use default message
    }

    throw new GafaelfawrError(errorMessage, response.status);
  }

  const data = await response.json();
  return CreateTokenResponseSchema.parse(data);
}

// =============================================================================
// Token Deletion
// =============================================================================

/**
 * Delete (revoke) a user token.
 *
 * @param username - Username who owns the token
 * @param tokenKey - 22-character token key to delete
 * @param csrfToken - CSRF token from login info
 * @param baseUrl - Gafaelfawr API base URL
 * @throws GafaelfawrError if request fails
 */
export async function deleteToken(
  username: string,
  tokenKey: string,
  csrfToken: string,
  baseUrl: string
): Promise<void> {
  const url = `${normalizeUrl(baseUrl)}/users/${encodeURIComponent(username)}/tokens/${encodeURIComponent(tokenKey)}`;

  const response = await fetch(url, {
    method: 'DELETE',
    credentials: 'include',
    headers: {
      'X-CSRF-Token': csrfToken,
    },
  });

  if (!response.ok) {
    let errorMessage = `Failed to delete token: ${response.status} ${response.statusText}`;
    try {
      const errorData = await response.json();
      const parsed = ErrorResponseSchema.safeParse(errorData);
      if (parsed.success) {
        errorMessage = formatValidationError(parsed.data.detail);
      }
    } catch {
      // Ignore JSON parse errors, use default message
    }

    throw new GafaelfawrError(errorMessage, response.status);
  }
}

// =============================================================================
// OpenID Connect Clients
// =============================================================================

/**
 * Throw the right error for a failed OIDC-client response.
 *
 * `notConfiguredOn404` distinguishes Gafaelfawr's two meanings of 404 on this
 * API: on the collection endpoints it means the environment has no OpenID
 * Connect server, which callers render as a dedicated empty state; on the
 * per-client routes it means no such client, an ordinary 404.
 */
async function throwOidcError(
  response: Response,
  fallback: string,
  { notConfiguredOn404 }: { notConfiguredOn404: boolean }
): Promise<never> {
  const message = await readErrorMessage(
    response,
    `${fallback}: ${response.status} ${response.statusText}`
  );
  if (notConfiguredOn404 && response.status === 404) {
    throw new OidcNotConfiguredError(message);
  }
  throw new GafaelfawrError(message, response.status);
}

/**
 * Fetch every registered OpenID Connect client.
 *
 * @param baseUrl - Gafaelfawr API base URL
 * @returns All OIDC clients (without secrets)
 * @throws OidcNotConfiguredError if this environment has no OIDC server
 * @throws GafaelfawrError for any other failure
 */
export async function fetchOidcClients(baseUrl: string): Promise<OIDCClient[]> {
  const url = `${normalizeUrl(baseUrl)}/oidc-clients`;

  const response = await fetch(url, {
    credentials: 'include',
  });

  if (!response.ok) {
    await throwOidcError(response, 'Failed to fetch OIDC clients', {
      notConfiguredOn404: true,
    });
  }

  const data = await response.json();
  return z.array(OIDCClientSchema).parse(data);
}

/**
 * Fetch a single OpenID Connect client.
 *
 * @param clientId - Server-assigned client identifier
 * @param baseUrl - Gafaelfawr API base URL
 * @returns The client (without its secret, which is never readable again)
 * @throws GafaelfawrError if the request fails or the client does not exist
 */
export async function fetchOidcClient(
  clientId: string,
  baseUrl: string
): Promise<OIDCClient> {
  const url = `${normalizeUrl(baseUrl)}/oidc-clients/${encodeURIComponent(clientId)}`;

  const response = await fetch(url, {
    credentials: 'include',
  });

  if (!response.ok) {
    await throwOidcError(response, 'Failed to fetch OIDC client', {
      notConfiguredOn404: false,
    });
  }

  const data = await response.json();
  return OIDCClientSchema.parse(data);
}

/**
 * Register a new OpenID Connect client.
 *
 * The returned `client_secret` is the only time Gafaelfawr discloses it — there
 * is no rotate endpoint — so callers must surface it to the operator once and
 * not persist it anywhere else.
 *
 * @param request - The client fields to set
 * @param csrfToken - CSRF token from login info
 * @param baseUrl - Gafaelfawr API base URL
 * @returns The created client, including its one-time secret
 * @throws OidcNotConfiguredError if this environment has no OIDC server
 * @throws GafaelfawrError for any other failure (403, 422, …)
 */
export async function createOidcClient(
  request: OIDCClientUpdate,
  csrfToken: string,
  baseUrl: string
): Promise<OIDCClientWithSecret> {
  const url = `${normalizeUrl(baseUrl)}/oidc-clients`;

  const response = await fetch(url, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'x-csrf-token': csrfToken,
    },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    await throwOidcError(response, 'Failed to create OIDC client', {
      notConfiguredOn404: true,
    });
  }

  const data = await response.json();
  return OIDCClientWithSecretSchema.parse(data);
}

/**
 * Update an existing OpenID Connect client.
 *
 * Gafaelfawr exposes this as PATCH but requires `return_uri` and `description`
 * on every call, so `request` carries the client's complete updatable state
 * rather than only the changed fields.
 *
 * @param clientId - Server-assigned client identifier
 * @param request - The full set of updatable fields
 * @param csrfToken - CSRF token from login info
 * @param baseUrl - Gafaelfawr API base URL
 * @returns The updated client
 * @throws GafaelfawrError if the request fails or the client does not exist
 */
export async function updateOidcClient(
  clientId: string,
  request: OIDCClientUpdate,
  csrfToken: string,
  baseUrl: string
): Promise<OIDCClient> {
  const url = `${normalizeUrl(baseUrl)}/oidc-clients/${encodeURIComponent(clientId)}`;

  const response = await fetch(url, {
    method: 'PATCH',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'x-csrf-token': csrfToken,
    },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    await throwOidcError(response, 'Failed to update OIDC client', {
      notConfiguredOn404: false,
    });
  }

  const data = await response.json();
  return OIDCClientSchema.parse(data);
}

/**
 * Delete an OpenID Connect client.
 *
 * @param clientId - Server-assigned client identifier
 * @param csrfToken - CSRF token from login info
 * @param baseUrl - Gafaelfawr API base URL
 * @throws GafaelfawrError if the request fails or the client does not exist
 */
export async function deleteOidcClient(
  clientId: string,
  csrfToken: string,
  baseUrl: string
): Promise<void> {
  const url = `${normalizeUrl(baseUrl)}/oidc-clients/${encodeURIComponent(clientId)}`;

  const response = await fetch(url, {
    method: 'DELETE',
    credentials: 'include',
    headers: {
      'x-csrf-token': csrfToken,
    },
  });

  if (!response.ok) {
    await throwOidcError(response, 'Failed to delete OIDC client', {
      notConfiguredOn404: false,
    });
  }
}

// =============================================================================
// GitHub Actions token exchange projects
// =============================================================================

/**
 * Build the error for a failed GitHub project response from Gafaelfawr's
 * `ErrorModel` body.
 *
 * Unlike {@link readErrorMessage}, this keeps the parts the admin UI branches
 * on: the message is Gafaelfawr's own (each entry's `msg`, joined with `; `
 * when a validation error has several), with no location prefix, and the
 * first entry's `type` and `loc` travel beside it as `errorType` and `loc`, so
 * a form can attach the message to the field `loc` names and tell apart the
 * 409s and 422s that share a status. The parsed body is kept as `details`.
 *
 * A body that is missing, unparseable, or not an `ErrorModel` (an ingress
 * error page, say) gives the `fallback` plus the status line, with no
 * `errorType` or `loc`.
 */
async function readGitHubError(
  response: Response,
  fallback: string
): Promise<GafaelfawrError> {
  const fallbackMessage = `${fallback}: ${response.status} ${response.statusText}`;
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return new GafaelfawrError(fallbackMessage, response.status);
  }

  const parsed = ErrorResponseSchema.safeParse(body);
  if (!parsed.success) {
    return new GafaelfawrError(fallbackMessage, response.status);
  }

  const { detail } = parsed.data;
  if (typeof detail === 'string') {
    return new GafaelfawrError(detail, response.status, parsed.data);
  }

  const entries = Array.isArray(detail) ? detail : [detail];
  const [first] = entries;
  if (first === undefined) {
    return new GafaelfawrError(fallbackMessage, response.status, parsed.data);
  }

  return new GafaelfawrError(
    entries.map((entry) => entry.msg).join('; '),
    response.status,
    parsed.data,
    { errorType: first.type, loc: first.loc ?? null }
  );
}

/** URL of one GitHub project. */
function gitHubProjectUrl(baseUrl: string, projectId: number): string {
  return `${normalizeUrl(baseUrl)}/github/projects/${encodeURIComponent(String(projectId))}`;
}

/**
 * Fetch the registered GitHub projects.
 *
 * Calls `GET {base}/github/projects`, which requires `admin:token`. The
 * response is the complete matching list: the API has no pagination.
 *
 * @param filters - Optional exact-match filters; empty ones are not sent
 * @param baseUrl - Gafaelfawr API base URL
 * @returns Every project matching the filters
 * @throws GafaelfawrError carrying the status, Gafaelfawr's message, and its
 *   `errorType` / `loc`. A 404 here means GitHub Actions token exchange is not
 *   configured in this environment; a 403 means the caller lacks
 *   `admin:token`.
 */
export async function fetchGitHubProjects(
  filters: GitHubProjectFilters,
  baseUrl: string
): Promise<GitHubProject[]> {
  const params = new URLSearchParams();
  if (filters.repository) {
    params.set('repository', filters.repository);
  }
  if (filters.username) {
    params.set('username', filters.username);
  }
  if (filters.template) {
    params.set('template', filters.template);
  }
  if (filters.requestedBy) {
    params.set('requested_by', filters.requestedBy);
  }

  const queryString = params.toString();
  const url = `${normalizeUrl(baseUrl)}/github/projects${queryString ? `?${queryString}` : ''}`;

  const response = await fetch(url, {
    credentials: 'include',
  });

  if (!response.ok) {
    throw await readGitHubError(response, 'Failed to fetch GitHub projects');
  }

  const data = await response.json();
  return z.array(GitHubProjectSchema).parse(data);
}

/**
 * Fetch one GitHub project.
 *
 * @param projectId - Gafaelfawr's numeric project id
 * @param baseUrl - Gafaelfawr API base URL
 * @returns The project
 * @throws GafaelfawrError carrying the status, message, `errorType` and
 *   `loc`; a 404 means there is no such project (or token exchange is not
 *   configured at all)
 */
export async function fetchGitHubProject(
  projectId: number,
  baseUrl: string
): Promise<GitHubProject> {
  const response = await fetch(gitHubProjectUrl(baseUrl, projectId), {
    credentials: 'include',
  });

  if (!response.ok) {
    throw await readGitHubError(response, 'Failed to fetch GitHub project');
  }

  const data = await response.json();
  return GitHubProjectSchema.parse(data);
}

/**
 * Register a GitHub project directly (not from a template).
 *
 * @param request - The project to create; `max_lifetime` in seconds
 * @param csrfToken - CSRF token from login info
 * @param baseUrl - Gafaelfawr API base URL
 * @returns The created project, with its derived username and pinned ids
 * @throws GafaelfawrError carrying the status, message, `errorType` and
 *   `loc`: 409 for an overlap (`github_project_overlap`) or a username in use
 *   (`duplicate_username`); 422 for `unknown_repository`, `invalid_username`,
 *   `invalid_scopes` or `invalid_max_lifetime`; 502 `github_unavailable` when
 *   GitHub could not be reached (nothing was changed).
 */
export async function createGitHubProject(
  request: GitHubProjectCreate,
  csrfToken: string,
  baseUrl: string
): Promise<GitHubProject> {
  const response = await fetch(`${normalizeUrl(baseUrl)}/github/projects`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'x-csrf-token': csrfToken,
    },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    throw await readGitHubError(response, 'Failed to create GitHub project');
  }

  const data = await response.json();
  return GitHubProjectSchema.parse(data);
}

/**
 * Change a GitHub project.
 *
 * A sparse PATCH: send only the fields to change. An optional field set to
 * `null` is cleared, and `username: null` asks Gafaelfawr to derive the bot
 * username again from the repository. Disabling a project
 * (`enabled: false`) revokes its outstanding tokens.
 *
 * @param projectId - Gafaelfawr's numeric project id
 * @param patch - The changed fields; `max_lifetime` in seconds
 * @param csrfToken - CSRF token from login info
 * @param baseUrl - Gafaelfawr API base URL
 * @returns The updated project
 * @throws GafaelfawrError carrying the status, message, `errorType` and
 *   `loc`, with the same 409 / 422 / 502 cases as
 *   {@link createGitHubProject}, plus 404 for an unknown project
 */
export async function updateGitHubProject(
  projectId: number,
  patch: GitHubProjectUpdate,
  csrfToken: string,
  baseUrl: string
): Promise<GitHubProject> {
  const response = await fetch(gitHubProjectUrl(baseUrl, projectId), {
    method: 'PATCH',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'x-csrf-token': csrfToken,
    },
    body: JSON.stringify(patch),
  });

  if (!response.ok) {
    throw await readGitHubError(response, 'Failed to update GitHub project');
  }

  const data = await response.json();
  return GitHubProjectSchema.parse(data);
}

/**
 * Delete a GitHub project, revoking its outstanding tokens.
 *
 * @param projectId - Gafaelfawr's numeric project id
 * @param csrfToken - CSRF token from login info
 * @param baseUrl - Gafaelfawr API base URL
 * @throws GafaelfawrError carrying the status, message, `errorType` and
 *   `loc`; a 404 means there is no such project
 */
export async function deleteGitHubProject(
  projectId: number,
  csrfToken: string,
  baseUrl: string
): Promise<void> {
  const response = await fetch(gitHubProjectUrl(baseUrl, projectId), {
    method: 'DELETE',
    credentials: 'include',
    headers: {
      'x-csrf-token': csrfToken,
    },
  });

  if (!response.ok) {
    throw await readGitHubError(response, 'Failed to delete GitHub project');
  }
}

// =============================================================================
// GitHub Actions token exchange project templates
// =============================================================================

/** URL of the template collection. */
function gitHubProjectTemplatesUrl(baseUrl: string): string {
  return `${normalizeUrl(baseUrl)}/github/project-templates`;
}

/** URL of one template, with its name URL-encoded as a path segment. */
function gitHubProjectTemplateUrl(baseUrl: string, name: string): string {
  return `${gitHubProjectTemplatesUrl(baseUrl)}/${encodeURIComponent(name)}`;
}

/**
 * Fetch the GitHub project templates.
 *
 * Calls `GET {base}/github/project-templates`, which requires `admin:token`.
 * The response is the complete list: the API has no pagination or filters.
 *
 * @param baseUrl - Gafaelfawr API base URL
 * @returns Every template
 * @throws GafaelfawrError carrying the status, Gafaelfawr's message, and its
 *   `errorType` / `loc`. A 404 here means GitHub Actions token exchange is not
 *   configured in this environment; a 403 means the caller lacks
 *   `admin:token`.
 */
export async function fetchGitHubProjectTemplates(
  baseUrl: string
): Promise<GitHubProjectTemplate[]> {
  const response = await fetch(gitHubProjectTemplatesUrl(baseUrl), {
    credentials: 'include',
  });

  if (!response.ok) {
    throw await readGitHubError(
      response,
      'Failed to fetch GitHub project templates'
    );
  }

  const data = await response.json();
  return z.array(GitHubProjectTemplateSchema).parse(data);
}

/**
 * Fetch one GitHub project template.
 *
 * @param name - The template's name (its key)
 * @param baseUrl - Gafaelfawr API base URL
 * @returns The template
 * @throws GafaelfawrError carrying the status, message, `errorType` and
 *   `loc`; a 404 means there is no such template (or token exchange is not
 *   configured at all)
 */
export async function fetchGitHubProjectTemplate(
  name: string,
  baseUrl: string
): Promise<GitHubProjectTemplate> {
  const response = await fetch(gitHubProjectTemplateUrl(baseUrl, name), {
    credentials: 'include',
  });

  if (!response.ok) {
    throw await readGitHubError(
      response,
      'Failed to fetch GitHub project template'
    );
  }

  const data = await response.json();
  return GitHubProjectTemplateSchema.parse(data);
}

/**
 * Create a GitHub project template.
 *
 * @param request - The template to create; owners as bare names,
 *   `max_lifetime` in seconds
 * @param csrfToken - CSRF token from login info
 * @param baseUrl - Gafaelfawr API base URL
 * @returns The created template, with each owner's pinned id
 * @throws GafaelfawrError carrying the status, message, `errorType` and
 *   `loc`: 409 when a template with that name exists; 422 for
 *   `unknown_owner`, `invalid_scopes` or `invalid_max_lifetime`; 502
 *   `github_unavailable` when an owner could not be looked up (nothing was
 *   changed).
 */
export async function createGitHubProjectTemplate(
  request: GitHubProjectTemplateCreate,
  csrfToken: string,
  baseUrl: string
): Promise<GitHubProjectTemplate> {
  const response = await fetch(gitHubProjectTemplatesUrl(baseUrl), {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'x-csrf-token': csrfToken,
    },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    throw await readGitHubError(
      response,
      'Failed to create GitHub project template'
    );
  }

  const data = await response.json();
  return GitHubProjectTemplateSchema.parse(data);
}

/**
 * Change a GitHub project template.
 *
 * A sparse PATCH: send only the fields to change, with `null` clearing an
 * optional field. The name cannot be changed. Changes apply only to projects
 * provisioned afterwards, and disabling a template (`enabled: false`) only
 * blocks new provisioning.
 *
 * @param name - The template's name (its key)
 * @param patch - The changed fields; owners as bare names, `max_lifetime` in
 *   seconds
 * @param csrfToken - CSRF token from login info
 * @param baseUrl - Gafaelfawr API base URL
 * @returns The updated template
 * @throws GafaelfawrError carrying the status, message, `errorType` and
 *   `loc`, with the same 422 / 502 cases as
 *   {@link createGitHubProjectTemplate}, plus 404 for an unknown template
 */
export async function updateGitHubProjectTemplate(
  name: string,
  patch: GitHubProjectTemplateUpdate,
  csrfToken: string,
  baseUrl: string
): Promise<GitHubProjectTemplate> {
  const response = await fetch(gitHubProjectTemplateUrl(baseUrl, name), {
    method: 'PATCH',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'x-csrf-token': csrfToken,
    },
    body: JSON.stringify(patch),
  });

  if (!response.ok) {
    throw await readGitHubError(
      response,
      'Failed to update GitHub project template'
    );
  }

  const data = await response.json();
  return GitHubProjectTemplateSchema.parse(data);
}

/**
 * Delete a GitHub project template.
 *
 * Gafaelfawr refuses (409) while any project provisioned from the template
 * exists; disabling the template is the alternative.
 *
 * @param name - The template's name (its key)
 * @param csrfToken - CSRF token from login info
 * @param baseUrl - Gafaelfawr API base URL
 * @throws GafaelfawrError carrying the status, message, `errorType` and
 *   `loc`: 404 for an unknown template, 409 when projects were provisioned
 *   from it (the message gives their number)
 */
export async function deleteGitHubProjectTemplate(
  name: string,
  csrfToken: string,
  baseUrl: string
): Promise<void> {
  const response = await fetch(gitHubProjectTemplateUrl(baseUrl, name), {
    method: 'DELETE',
    credentials: 'include',
    headers: {
      'x-csrf-token': csrfToken,
    },
  });

  if (!response.ok) {
    throw await readGitHubError(
      response,
      'Failed to delete GitHub project template'
    );
  }
}

/**
 * Provision a GitHub project from a template.
 *
 * Calls `POST {base}/github/project-templates/{name}/projects`. Every field
 * other than the repository, description and requester comes from the
 * template, and Gafaelfawr enforces the template's owner and
 * repository-pattern rules. Provisioning is idempotent: a repository already
 * provisioned from this template returns the existing project with HTTP 200
 * rather than 201, which the result reports as `created: false`.
 *
 * @param templateName - Name of the template to provision from
 * @param request - The repository, and optionally description and
 *   requested-by
 * @param csrfToken - CSRF token from login info
 * @param baseUrl - Gafaelfawr API base URL
 * @returns The project, and whether it was newly created
 * @throws GafaelfawrError carrying the status, message, `errorType` and
 *   `loc`: 404 for an unknown template; 409 for a disabled template
 *   (`template_disabled`), an overlap (`github_project_overlap`) or a
 *   username in use (`duplicate_username`); 422 for `unknown_repository`,
 *   `repository_not_allowed` or `invalid_username`; 502
 *   `github_unavailable` (nothing was changed).
 */
export async function provisionGitHubProject(
  templateName: string,
  request: GitHubProjectProvision,
  csrfToken: string,
  baseUrl: string
): Promise<GitHubProjectProvisionResult> {
  const response = await fetch(
    `${gitHubProjectTemplateUrl(baseUrl, templateName)}/projects`,
    {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'x-csrf-token': csrfToken,
      },
      body: JSON.stringify(request),
    }
  );

  if (!response.ok) {
    throw await readGitHubError(response, 'Failed to provision GitHub project');
  }

  const data = await response.json();
  return {
    project: GitHubProjectSchema.parse(data),
    created: response.status === 201,
  };
}

// =============================================================================
// Utilities
// =============================================================================

/**
 * Read the most specific error message a failed response offers.
 *
 * Gafaelfawr returns an `ErrorModel` (`{ detail: [...] }`) with 403/404/422, so
 * prefer that over the bare status line. Falls back to `fallback` when the body
 * is missing, unparseable, or shaped differently (e.g. an ingress-generated
 * error page).
 */
async function readErrorMessage(
  response: Response,
  fallback: string
): Promise<string> {
  try {
    const errorData = await response.json();
    const parsed = ErrorResponseSchema.safeParse(errorData);
    if (parsed.success) {
      return formatValidationError(parsed.data.detail);
    }
  } catch {
    // Ignore JSON parse errors and use the fallback message.
  }
  return fallback;
}

/**
 * Normalize URL by removing trailing slashes.
 *
 * @param url - URL to normalize
 * @returns URL without trailing slashes
 */
function normalizeUrl(url: string): string {
  let normalized = url;
  while (normalized.endsWith('/')) {
    normalized = normalized.slice(0, -1);
  }
  return normalized;
}

/** Default Gafaelfawr API URL for fallback */
export const DEFAULT_GAFAELFAWR_URL = '/auth/api/v1';
