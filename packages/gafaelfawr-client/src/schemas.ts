/**
 * Zod schemas for Gafaelfawr API responses.
 *
 * These schemas are the source of truth for types - all TypeScript types
 * are inferred from these schemas using z.infer<>.
 */
import { z } from 'zod';

// =============================================================================
// Enums
// =============================================================================

/**
 * Token type enum matching Gafaelfawr's token types.
 *
 * `github` tokens are minted by GitHub Actions token exchange for the bot
 * user of a registered GitHub project, and carry that project's id in
 * `github_project_id`. Code that handles every type should derive the list
 * from {@link TokenTypeSchema}`.options` rather than spell it out.
 */
export const TokenTypeSchema = z.enum([
  'session',
  'user',
  'notebook',
  'internal',
  'service',
  'oidc',
  'github',
]);

/** Token change action enum for history entries */
export const TokenChangeActionSchema = z.enum([
  'create',
  'revoke',
  'expire',
  'edit',
]);

// =============================================================================
// Component Schemas
// =============================================================================

/** Group membership schema */
export const GroupSchema = z.object({
  name: z.string().min(1),
  id: z.number().int().min(1),
});

/** Notebook quota schema */
export const NotebookQuotaSchema = z.object({
  cpu: z.number(),
  memory: z.number(),
  spawn: z.boolean().default(true),
});

/** TAP quota schema for one TAP service */
export const TapQuotaSchema = z.object({
  /** Maximum number of concurrent queries. */
  concurrent: z.number(),
  /**
   * Maximum number of bytes the service may bill for the user's queries within
   * a 24-hour window. `null` or absent when the service has no such quota.
   */
  bytes_billed: z.number().nullable().optional(),
  /**
   * Maximum number of bytes the service may process (scan) to produce the
   * user's query results within a 24-hour window. `null` or absent when the
   * service has no such quota.
   */
  bytes_processed: z.number().nullable().optional(),
});

/** User quota schema */
export const QuotaSchema = z.object({
  api: z.record(z.string(), z.number()).default({}),
  /** Mapping of filesystem mount points to disk quota allocations in bytes. */
  disk: z.record(z.string(), z.number()).default({}),
  notebook: NotebookQuotaSchema.nullable().optional(),
  tap: z.record(z.string(), TapQuotaSchema).default({}),
});

/** Scope description schema (from login config) */
export const ScopeSchema = z.object({
  name: z.string(),
  description: z.string(),
});

// =============================================================================
// API Response Schemas
// =============================================================================

/**
 * User info schema from GET /auth/api/v1/user-info
 */
export const UserInfoSchema = z.object({
  username: z.string().min(1).max(64),
  name: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
  uid: z.number().int().min(1).nullable().optional(),
  gid: z.number().int().min(1).nullable().optional(),
  groups: z.array(GroupSchema).default([]),
  quota: QuotaSchema.nullable().optional(),
});

/**
 * Login info schema from GET /auth/api/v1/login
 * Contains CSRF token and available scopes
 */
export const LoginInfoSchema = z.object({
  csrf: z.string(),
  username: z.string(),
  scopes: z.array(z.string()),
  config: z.object({
    scopes: z.array(ScopeSchema),
  }),
});

/**
 * Token info schema from token endpoints
 *
 * Used for:
 * - GET /auth/api/v1/users/{username}/tokens (list)
 * - GET /auth/api/v1/users/{username}/tokens/{key} (detail)
 * - POST /auth/api/v1/users/{username}/tokens (create response)
 */
export const TokenInfoSchema = z.object({
  username: z.string().min(1).max(64),
  token_type: TokenTypeSchema,
  service: z.string().max(64).nullable().optional(),
  scopes: z.array(z.string()),
  created: z.number().int().optional(),
  expires: z.number().int().nullable().optional(),
  token: z.string().length(22),
  token_name: z.string().max(64).nullable().optional(),
  last_used: z.number().int().nullable().optional(),
  parent: z.string().length(22).nullable().optional(),
  /**
   * Id of the GitHub project that authorized the token. Only set for tokens
   * of type `github`; Gafaelfawr leaves it out otherwise.
   */
  github_project_id: z.number().int().nullable().optional(),
});

/**
 * Token change history entry schema
 * From GET /auth/api/v1/users/{username}/token-change-history
 */
export const TokenChangeHistoryEntrySchema = z.object({
  token: z.string().length(22),
  username: z.string().min(1).max(64),
  token_type: TokenTypeSchema,
  token_name: z.string().nullable().optional(),
  parent: z.string().length(22).nullable().optional(),
  scopes: z.array(z.string()),
  service: z.string().nullable().optional(),
  expires: z.number().int().nullable().optional(),
  actor: z.string().min(1).max(64),
  action: TokenChangeActionSchema,
  old_token_name: z.string().nullable().optional(),
  old_scopes: z.array(z.string()).nullable().optional(),
  old_expires: z.number().int().nullable().optional(),
  ip_address: z.string().nullable().optional(),
  event_time: z.number().int(),
  /**
   * Id of the GitHub project that authorized the token. Only set for tokens
   * of type `github`; Gafaelfawr leaves it out otherwise.
   */
  github_project_id: z.number().int().nullable().optional(),
});

// =============================================================================
// OpenID Connect Clients
// =============================================================================

/**
 * Public data about a registered OpenID Connect relying party.
 *
 * From `GET /auth/api/v1/oidc-clients` (list) and
 * `GET /auth/api/v1/oidc-clients/{client_id}` (detail).
 *
 * `created` and `last_modified` are Gafaelfawr `UtcDatetime` values — ISO 8601
 * date-time strings — validated with offsets allowed, since the server may
 * serialize UTC as either `Z` or `+00:00`. They are deliberately left as
 * strings rather than coerced to `Date` so the parsed value stays JSON-
 * serializable across the RSC boundary; callers format them themselves.
 *
 * Never carries `client_secret`: Gafaelfawr returns the secret only from the
 * create call (see {@link OIDCClientWithSecretSchema}).
 */
export const OIDCClientSchema = z.object({
  return_uri: z.string().min(1),
  description: z.string().min(1),
  notes: z.string().nullable().optional(),
  client_id: z.string().min(1),
  last_modified_by: z.string().min(1),
  created: z.iso.datetime({ offset: true }),
  last_modified: z.iso.datetime({ offset: true }),
  url: z.string().nullable().optional(),
});

/**
 * A newly created OpenID Connect client, including its secret.
 *
 * From `POST /auth/api/v1/oidc-clients` (201). The `client_secret` is returned
 * **only** here and can never be read back, so the UI must show it once and
 * tell the operator to store it.
 */
export const OIDCClientWithSecretSchema = OIDCClientSchema.extend({
  client_secret: z.string().min(1),
});

/**
 * The OpenID Connect client fields a caller may set.
 *
 * Body of both `POST /auth/api/v1/oidc-clients` and
 * `PATCH /auth/api/v1/oidc-clients/{client_id}`. Despite the PATCH verb,
 * Gafaelfawr requires `return_uri` and `description` on every update, so an
 * edit sends the complete updatable state rather than a sparse diff.
 *
 * `client_id`, `created`, `last_modified`, and `last_modified_by` are all
 * server-assigned and therefore absent here.
 */
export const OIDCClientUpdateSchema = z.object({
  return_uri: z.string().min(1),
  description: z.string().min(1),
  notes: z.string().nullable().optional(),
});

// =============================================================================
// GitHub Actions token exchange projects
// =============================================================================

/**
 * A GitHub repository as `owner/name`, as Gafaelfawr validates it.
 *
 * The owner follows GitHub's account-name rules (alphanumerics and single
 * interior hyphens); the name allows letters, digits, `.`, `_` and `-`.
 */
export const GITHUB_REPOSITORY_PATTERN =
  /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-[a-zA-Z0-9])*\/[a-zA-Z0-9._-]+$/;

/** A bot username a GitHub project mints tokens for: `bot-gh-` plus a slug. */
export const GITHUB_BOT_USERNAME_PATTERN =
  /^bot-gh-[a-z0-9](?:[a-z0-9]|-[a-z0-9])*$/;

/**
 * A registered GitHub project: a trust entry that lets a GitHub Actions
 * workflow exchange its OIDC ID token for a short-lived Gafaelfawr token.
 *
 * From `GET /auth/api/v1/github/projects` (list), `GET .../projects/{id}`
 * (detail), and the create and update responses.
 *
 * `max_lifetime` arrives as an ISO 8601 duration string (`PT1H`), while the
 * create and update bodies send it as a number of seconds. `created` and
 * `modified` are ISO 8601 date-time strings (Gafaelfawr's `UtcDatetime`),
 * kept as strings like the OIDC client timestamps, unlike the epoch seconds
 * on {@link TokenInfoSchema}.
 *
 * The response is validated for shape rather than re-checked against every
 * pattern Gafaelfawr enforces on input: the server has already validated it.
 */
export const GitHubProjectSchema = z.object({
  id: z.number().int(),
  /** Template the project was provisioned from, or null if created directly */
  template: z.string().min(1).max(64).nullable().optional(),
  description: z.string().nullable().optional(),
  /** Opaque `<source>:<identifier>` of whoever the project was created for */
  requested_by: z.string().min(1).max(256).nullable().optional(),
  /** Bot username minted tokens are issued to (`bot-gh-...`) */
  username: z.string().min(1).max(64),
  /** GitHub repository as `owner/name` */
  repository: z.string().min(3).max(140),
  /** GitHub's numeric repository id, pinned when the repository was set */
  repository_id: z.number().int(),
  /** GitHub's numeric id of the repository owner, pinned likewise */
  repository_owner_id: z.number().int(),
  /** Workflow file constraint; any workflow matches when unset */
  workflow: z.string().min(1).nullable().optional(),
  /** GitHub Actions environment constraint; any matches when unset */
  environment: z.string().min(1).nullable().optional(),
  /** Git ref constraint, exact or a prefix ending in `/`; any when unset */
  ref: z.string().min(1).nullable().optional(),
  /** Maximum scopes a minted token may carry (possibly none) */
  scopes: z.array(z.string()),
  /** Maximum lifetime of a minted token, as an ISO 8601 duration */
  max_lifetime: z.iso.duration(),
  uid: z.number().int().min(1).nullable().optional(),
  gid: z.number().int().min(1).nullable().optional(),
  groups: z.array(GroupSchema).nullable().optional(),
  /** Disabled projects are kept but never match */
  enabled: z.boolean(),
  created: z.iso.datetime({ offset: true }),
  created_by: z.string(),
  modified: z.iso.datetime({ offset: true }),
  modified_by: z.string(),
});

/**
 * Fields for registering a GitHub project directly.
 *
 * Body of `POST /auth/api/v1/github/projects`. Only `repository` and `scopes`
 * are required; an omitted `username` is derived as `bot-gh-<owner>-<repo>`,
 * and an omitted `max_lifetime` defaults to one hour (or the configured cap,
 * if shorter). `max_lifetime` is sent as a number of seconds.
 */
export const GitHubProjectCreateSchema = z.object({
  repository: z.string().min(3).max(140).regex(GITHUB_REPOSITORY_PATTERN),
  scopes: z.array(z.string()),
  description: z.string().nullable().optional(),
  requested_by: z.string().min(1).max(256).nullable().optional(),
  username: z
    .string()
    .min(1)
    .max(64)
    .regex(GITHUB_BOT_USERNAME_PATTERN)
    .nullable()
    .optional(),
  workflow: z.string().min(1).nullable().optional(),
  environment: z.string().min(1).nullable().optional(),
  ref: z.string().min(6).startsWith('refs/').nullable().optional(),
  /** Maximum lifetime of a minted token, in seconds */
  max_lifetime: z.number().int().min(1).nullable().optional(),
  uid: z.number().int().min(1).nullable().optional(),
  gid: z.number().int().min(1).nullable().optional(),
  groups: z.array(GroupSchema).nullable().optional(),
  enabled: z.boolean().optional(),
});

/**
 * Changes to a GitHub project.
 *
 * Body of `PATCH /auth/api/v1/github/projects/{project_id}`. A real sparse
 * PATCH, unlike the OIDC client update: fields left out are unchanged, and an
 * optional field set to `null` is cleared. Setting `username` to `null` asks
 * Gafaelfawr to derive it again from the (possibly new) repository.
 * `max_lifetime` is sent as a number of seconds.
 */
export const GitHubProjectUpdateSchema = GitHubProjectCreateSchema.extend({
  repository: GitHubProjectCreateSchema.shape.repository.nullable().optional(),
  scopes: z.array(z.string()).nullable().optional(),
  enabled: z.boolean().nullable().optional(),
});

// =============================================================================
// GitHub Actions token exchange project templates
// =============================================================================

/**
 * A project template name: a lowercase slug of at most 64 characters, used in
 * URLs and by provisioners, and immutable once the template exists.
 */
export const GITHUB_PROJECT_TEMPLATE_NAME_PATTERN =
  /^[a-z0-9](?:[a-z0-9]|-[a-z0-9])*$/;

/**
 * A GitHub owner (organization or user) name, as Gafaelfawr validates it in a
 * template's owner list: alphanumerics and single interior hyphens, at most
 * 39 characters.
 */
export const GITHUB_OWNER_PATTERN =
  /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-[a-zA-Z0-9])*$/;

/**
 * A GitHub owner with its pinned numeric id, as a template reports it.
 *
 * Gafaelfawr pins the id when the owner is added so the template keeps
 * trusting the original account if the name is later reused.
 */
export const GitHubOwnerSchema = z.object({
  /** Login of the owner, as GitHub reports it */
  name: z.string(),
  /** GitHub's numeric id of the owner */
  id: z.number().int(),
});

/**
 * A GitHub project template: the pre-approved shape a lower-privilege
 * provisioner (such as Templatebot) creates projects from.
 *
 * From `GET /auth/api/v1/github/project-templates` (list),
 * `GET .../project-templates/{name}` (detail), and the create and update
 * responses. Templates are keyed by their immutable `name`.
 *
 * A template fixes every field of a project except the repository, its
 * description and its requester, so it shares the project's constraint,
 * scope, lifetime, identity and audit fields (with the same response rules:
 * `max_lifetime` an ISO 8601 duration, timestamps ISO 8601 date-times). It
 * adds the owners whose repositories may be provisioned from it, each with
 * its pinned id, and an optional pattern on the repository name. Shape is
 * checked, not the input patterns Gafaelfawr already enforced.
 */
export const GitHubProjectTemplateSchema = GitHubProjectSchema.pick({
  description: true,
  workflow: true,
  environment: true,
  ref: true,
  scopes: true,
  max_lifetime: true,
  uid: true,
  gid: true,
  groups: true,
  enabled: true,
  created: true,
  created_by: true,
  modified: true,
  modified_by: true,
}).extend({
  /** Identifier of the template, used in URLs; immutable */
  name: z.string().min(1).max(64),
  /** GitHub owners whose repositories may be provisioned, with pinned ids */
  owners: z.array(GitHubOwnerSchema).min(1),
  /**
   * Regular expression the repository name (without its owner) must match in
   * full, case-insensitively; any name is allowed when unset
   */
  repository_pattern: z.string().min(1).nullable().optional(),
});

/**
 * Fields for creating a GitHub project template.
 *
 * Body of `POST /auth/api/v1/github/project-templates`. Only `name`, `owners`
 * and `scopes` are required. Owners are sent as bare names (Gafaelfawr looks
 * each up on GitHub and pins its id), unlike the `{ name, id }` objects a
 * template reports. The constraint, scope, lifetime and identity fields
 * follow the same rules as {@link GitHubProjectCreateSchema}, including
 * `max_lifetime` as a number of seconds.
 */
export const GitHubProjectTemplateCreateSchema = GitHubProjectCreateSchema.pick(
  {
    description: true,
    workflow: true,
    environment: true,
    ref: true,
    scopes: true,
    max_lifetime: true,
    uid: true,
    gid: true,
    groups: true,
    enabled: true,
  }
).extend({
  name: z.string().min(1).max(64).regex(GITHUB_PROJECT_TEMPLATE_NAME_PATTERN),
  owners: z.array(z.string().min(1).max(39).regex(GITHUB_OWNER_PATTERN)).min(1),
  repository_pattern: z.string().min(1).nullable().optional(),
});

/**
 * Changes to a GitHub project template.
 *
 * Body of `PATCH /auth/api/v1/github/project-templates/{name}`. A sparse
 * PATCH like {@link GitHubProjectUpdateSchema}: fields left out are
 * unchanged, and an optional field set to `null` is cleared. The name cannot
 * be changed, so it is not a field. A new owner list must still name at least
 * one owner. Changes apply only to projects provisioned afterwards.
 */
export const GitHubProjectTemplateUpdateSchema =
  GitHubProjectTemplateCreateSchema.omit({ name: true }).extend({
    owners: GitHubProjectTemplateCreateSchema.shape.owners
      .nullable()
      .optional(),
    scopes: z.array(z.string()).nullable().optional(),
    enabled: z.boolean().nullable().optional(),
  });

/**
 * Request to provision a GitHub project from a template.
 *
 * Body of `POST /auth/api/v1/github/project-templates/{name}/projects`. Only
 * the repository and the descriptive fields can be chosen: every other field
 * comes from the template, and the bot username is always derived from the
 * repository. The template's owner and repository-pattern rules are enforced
 * by Gafaelfawr.
 */
export const GitHubProjectProvisionSchema = GitHubProjectCreateSchema.pick({
  repository: true,
  description: true,
  requested_by: true,
});

// =============================================================================
// Request Schemas
// =============================================================================

/**
 * Token creation request schema
 * For POST /auth/api/v1/users/{username}/tokens
 */
export const CreateTokenRequestSchema = z.object({
  token_name: z.string().min(1).max(64),
  scopes: z.array(z.string()),
  expires: z.number().int().nullable().optional(),
});

/**
 * Admin service-token creation request schema
 * For the admin endpoint POST /auth/api/v1/tokens with token_type "service".
 *
 * Unlike the user-token request, the target bot username travels in the body
 * (the admin endpoint is not scoped to a username path segment), and optional
 * identity metadata (name/email/uid/gid/groups) may be supplied for the bot
 * user.
 *
 * Note: unlike the user-token request, there is no `token_name` — Gafaelfawr's
 * service path rejects it (`Tokens of type service cannot have a name`).
 */
export const AdminTokenRequestSchema = z.object({
  username: z.string().min(1).max(64),
  token_type: z.literal('service'),
  scopes: z.array(z.string()),
  expires: z.number().int().nullable().optional(),
  name: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
  uid: z.number().int().min(1).nullable().optional(),
  gid: z.number().int().min(1).nullable().optional(),
  groups: z.array(GroupSchema).optional(),
});

/**
 * Token creation response schema
 * Returns the full token string (only shown once)
 */
export const CreateTokenResponseSchema = z.object({
  token: z.string(),
});

// =============================================================================
// Error Schemas
// =============================================================================

/**
 * Pydantic validation error schema
 * Returned in 422 responses
 */
export const ValidationErrorSchema = z.object({
  loc: z
    .array(z.union([z.string(), z.number()]))
    .nullable()
    .optional(),
  msg: z.string(),
  type: z.string(),
});

/**
 * Error response schema from Gafaelfawr
 * The detail field can be a string, single error, or array of errors
 */
export const ErrorResponseSchema = z.object({
  detail: z.union([
    z.string(),
    ValidationErrorSchema,
    z.array(ValidationErrorSchema),
  ]),
});

// =============================================================================
// Type Exports (inferred from schemas)
// =============================================================================

export type TokenType = z.infer<typeof TokenTypeSchema>;
export type TokenChangeAction = z.infer<typeof TokenChangeActionSchema>;
export type Group = z.infer<typeof GroupSchema>;
export type NotebookQuota = z.infer<typeof NotebookQuotaSchema>;
export type TapQuota = z.infer<typeof TapQuotaSchema>;
export type Quota = z.infer<typeof QuotaSchema>;
export type Scope = z.infer<typeof ScopeSchema>;
export type UserInfo = z.infer<typeof UserInfoSchema>;
export type LoginInfo = z.infer<typeof LoginInfoSchema>;
export type TokenInfo = z.infer<typeof TokenInfoSchema>;
export type TokenChangeHistoryEntry = z.infer<
  typeof TokenChangeHistoryEntrySchema
>;
export type OIDCClient = z.infer<typeof OIDCClientSchema>;
export type OIDCClientWithSecret = z.infer<typeof OIDCClientWithSecretSchema>;
export type OIDCClientUpdate = z.infer<typeof OIDCClientUpdateSchema>;
export type GitHubProject = z.infer<typeof GitHubProjectSchema>;
export type GitHubProjectCreate = z.infer<typeof GitHubProjectCreateSchema>;
export type GitHubProjectUpdate = z.infer<typeof GitHubProjectUpdateSchema>;
export type GitHubOwner = z.infer<typeof GitHubOwnerSchema>;
export type GitHubProjectTemplate = z.infer<typeof GitHubProjectTemplateSchema>;
export type GitHubProjectTemplateCreate = z.infer<
  typeof GitHubProjectTemplateCreateSchema
>;
export type GitHubProjectTemplateUpdate = z.infer<
  typeof GitHubProjectTemplateUpdateSchema
>;
export type GitHubProjectProvision = z.infer<
  typeof GitHubProjectProvisionSchema
>;
export type CreateTokenRequest = z.infer<typeof CreateTokenRequestSchema>;
export type AdminTokenRequest = z.infer<typeof AdminTokenRequestSchema>;
export type CreateTokenResponse = z.infer<typeof CreateTokenResponseSchema>;
export type ValidationError = z.infer<typeof ValidationErrorSchema>;
export type ErrorResponse = z.infer<typeof ErrorResponseSchema>;
