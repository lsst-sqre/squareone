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
  GitHubOwner,
  GitHubProject,
  GitHubProjectCreate,
  GitHubProjectProvision,
  GitHubProjectTemplate,
  GitHubProjectTemplateCreate,
  GitHubProjectTemplateUpdate,
  GitHubProjectUpdate,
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
 * Filters for the GitHub project listing, `GET /auth/api/v1/github/projects`.
 *
 * Every filter is an optional exact match (`repository` is compared
 * case-insensitively by Gafaelfawr) and they combine with AND. Empty strings
 * are treated as unset. The API has no pagination, sorting or substring
 * search: the response is the whole matching list.
 */
export type GitHubProjectFilters = {
  /** Only list projects for this repository, as `owner/name` */
  repository?: string;
  /** Only list projects minting tokens for this bot username */
  username?: string;
  /** Only list projects provisioned from this template */
  template?: string;
  /**
   * Only list projects created on behalf of this `<source>:<identifier>`
   * (sent as `requested_by`)
   */
  requestedBy?: string;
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

/** Variables for the create-GitHub-project mutation. */
export type CreateGitHubProjectVariables = {
  request: import('./schemas').GitHubProjectCreate;
  csrfToken: string;
  baseUrl: string;
};

/**
 * Variables for the update-GitHub-project mutation.
 *
 * `patch` is sparse: only the fields to change, with `null` clearing an
 * optional field.
 */
export type UpdateGitHubProjectVariables = {
  projectId: number;
  patch: import('./schemas').GitHubProjectUpdate;
  csrfToken: string;
  baseUrl: string;
};

/** Variables for the delete-GitHub-project mutation. */
export type DeleteGitHubProjectVariables = {
  projectId: number;
  csrfToken: string;
  baseUrl: string;
};

/**
 * Outcome of provisioning a GitHub project from a template.
 *
 * Provisioning is idempotent: asking again for a repository already
 * provisioned from the same template returns the existing project unchanged
 * (HTTP 200) instead of failing, so `created` tells the two apart.
 */
export type GitHubProjectProvisionResult = {
  /** The project: the new one, or the one that already existed */
  project: import('./schemas').GitHubProject;
  /**
   * `true` when Gafaelfawr created the project (HTTP 201), `false` when one
   * for this repository was already provisioned from this template (HTTP 200)
   */
  created: boolean;
};

/** Variables for the create-GitHub-project-template mutation. */
export type CreateGitHubProjectTemplateVariables = {
  request: import('./schemas').GitHubProjectTemplateCreate;
  csrfToken: string;
  baseUrl: string;
};

/**
 * Variables for the update-GitHub-project-template mutation.
 *
 * `patch` is sparse: only the fields to change, with `null` clearing an
 * optional field. The template name is the key, never a field to change.
 */
export type UpdateGitHubProjectTemplateVariables = {
  name: string;
  patch: import('./schemas').GitHubProjectTemplateUpdate;
  csrfToken: string;
  baseUrl: string;
};

/** Variables for the delete-GitHub-project-template mutation. */
export type DeleteGitHubProjectTemplateVariables = {
  name: string;
  csrfToken: string;
  baseUrl: string;
};

/** Variables for the provision-GitHub-project mutation. */
export type ProvisionGitHubProjectVariables = {
  /** Name of the template to provision from */
  templateName: string;
  request: import('./schemas').GitHubProjectProvision;
  csrfToken: string;
  baseUrl: string;
};
