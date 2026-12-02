/**
 * Type re-exports from schemas.
 *
 * This file provides a convenient way to import just types without
 * pulling in Zod schemas.
 */
export type {
  CreateTokenRequest,
  CreateTokenResponse,
  ErrorResponse,
  Group,
  LoginInfo,
  NotebookQuota,
  OIDCClient,
  OIDCClientUpdate,
  OIDCClientWithSecret,
  Quota,
  Scope,
  TapQuota,
  TokenChangeAction,
  TokenChangeHistoryEntry,
  TokenInfo,
  TokenType,
  UserInfo,
  ValidationError,
} from './schemas';

/**
 * Token history filter options for queries
 */
export type TokenHistoryFilters = {
  /** Filter by token type */
  tokenType?: string;
  /** Filter by specific token key */
  token?: string;
  /** Filter events since this date */
  since?: Date;
  /** Filter events until this date */
  until?: Date;
  /** Filter by IP address */
  ipAddress?: string;
  /** Limit number of results per page */
  limit?: number;
  /** Cursor for pagination */
  cursor?: string | null;
};

/**
 * Paginated response from token history endpoint
 */
export type TokenHistoryPage = {
  entries: import('./schemas').TokenChangeHistoryEntry[];
  nextCursor: string | null;
  totalCount: number | null;
};

/**
 * Field by which Gafaelfawr sorts an admin token listing.
 *
 * Ties are broken the same way every time: `created` sorts by creation time
 * and then token key; `username` sorts by username (by code point), then
 * creation time, then token key.
 */
export type TokenSort = 'created' | 'username';

/** Direction of a sorted listing. */
export type SortOrder = 'asc' | 'desc';

/**
 * Filters for the admin token listing, `GET /auth/api/v1/tokens`.
 *
 * Every filter is optional and they combine with AND. `username` and
 * `usernamePrefix` are mutually exclusive in the API; if both are set,
 * `username` wins and `usernamePrefix` is not sent. Unset `sort` / `order`
 * fall back to Gafaelfawr's defaults (`created`, `desc`).
 */
export type AdminTokenFilters = {
  /** Only list tokens of this type (e.g. `service`) */
  tokenType?: import('./schemas').TokenType;
  /** Only list tokens of this exact username */
  username?: string;
  /** Only list tokens whose username starts with this prefix */
  usernamePrefix?: string;
  /** Only list tokens holding every one of these scopes */
  scopes?: string[];
  /** Sort field */
  sort?: TokenSort;
  /** Sort direction */
  order?: SortOrder;
  /** Maximum number of tokens per page */
  limit?: number;
};

/**
 * One page of the admin token listing.
 */
export type AdminTokenListPage = {
  tokens: import('./schemas').TokenInfo[];
  /** Cursor for the next page, or `null` on the last page */
  nextCursor: string | null;
  /** Total number of matching tokens (from `X-Total-Count`), when known */
  totalCount: number | null;
};

/**
 * Variables for delete token mutation
 */
export type DeleteTokenVariables = {
  username: string;
  tokenKey: string;
  csrfToken: string;
  baseUrl: string;
};

/**
 * Variables for create token mutation
 */
export type CreateTokenVariables = {
  username: string;
  tokenName: string;
  scopes: string[];
  expires: Date | null;
  csrfToken: string;
  baseUrl: string;
};

/**
 * Variables for create service token mutation (admin endpoint).
 *
 * `username` is the target bot user; the optional metadata fields
 * (name/email/uid/gid/groups) are sent only when supplied. There is no
 * `tokenName` — Gafaelfawr's service path rejects a `token_name`.
 */
export type CreateServiceTokenVariables = {
  username: string;
  scopes: string[];
  expires: Date | null;
  name?: string | null;
  email?: string | null;
  uid?: number | null;
  gid?: number | null;
  groups?: import('./schemas').Group[];
  csrfToken: string;
  baseUrl: string;
};

/**
 * Variables for the create-OIDC-client mutation.
 *
 * `baseUrl` travels with the variables (rather than being closed over) so the
 * mutation config stays a plain object the hooks can share, matching the
 * token mutations.
 */
export type CreateOidcClientVariables = {
  request: import('./schemas').OIDCClientUpdate;
  csrfToken: string;
  baseUrl: string;
};

/**
 * Variables for the update-OIDC-client mutation.
 *
 * `request` is the client's complete updatable state, not a sparse diff:
 * Gafaelfawr's PATCH requires `return_uri` and `description` on every call.
 */
export type UpdateOidcClientVariables = {
  clientId: string;
  request: import('./schemas').OIDCClientUpdate;
  csrfToken: string;
  baseUrl: string;
};

/** Variables for the delete-OIDC-client mutation. */
export type DeleteOidcClientVariables = {
  clientId: string;
  csrfToken: string;
  baseUrl: string;
};
