// Gafaelfawr's rules for GitHub Actions token exchange projects and project
// templates, for the dev mocks.
//
// The dev stores (`githubProjectsStore.ts`, `githubProjectTemplatesStore.ts`)
// and the mock routes under `app/api/dev/gafaelfawr/v1/github/` reproduce what
// Gafaelfawr's `GitHubProjectService` and its Pydantic models do: body
// validation, bot username derivation, lifetime defaults and limits, reserved
// scopes, the repository and owner lookups that pin GitHub ids, the
// constraint-overlap check, and a template's owner and repository-pattern
// rules. They live here, apart from the stores' state, so both stores apply
// the same rules.
//
// Rule violations are thrown as `DevGitHubApiError`, which the routes turn
// into Gafaelfawr's `ErrorModel` body with the same status, error type and
// location. Colocated with the rest of the dev tooling so it never reaches the
// production build.

import {
  GITHUB_BOT_USERNAME_PATTERN,
  GITHUB_REPOSITORY_PATTERN,
  type GitHubOwner,
  type GitHubProject,
  type GitHubProjectCreate,
  GitHubProjectCreateSchema,
  type GitHubProjectProvision,
  GitHubProjectProvisionSchema,
  type GitHubProjectTemplate,
  type GitHubProjectTemplateCreate,
  GitHubProjectTemplateCreateSchema,
  type GitHubProjectTemplateUpdate,
  GitHubProjectTemplateUpdateSchema,
  type GitHubProjectUpdate,
  GitHubProjectUpdateSchema,
  mockGitHubProjects,
  mockGitHubProjectTemplates,
} from '@lsst-sqre/gafaelfawr-client';

/**
 * A rule violation, carrying what Gafaelfawr would answer with.
 *
 * `loc` follows FastAPI: `['body', <field>]` for a request field, or null for
 * an error about the request as a whole.
 */
export class DevGitHubApiError extends Error {
  readonly status: number;
  readonly type: string;
  readonly loc: (string | number)[] | null;

  constructor(
    status: number,
    type: string,
    message: string,
    loc: (string | number)[] | null = null
  ) {
    super(message);
    this.name = 'DevGitHubApiError';
    this.status = status;
    this.type = type;
    this.loc = loc;
  }
}

/**
 * The current time as Gafaelfawr stores a project's or template's `created`
 * and `modified`: UTC, whole seconds.
 */
export function devGitHubTimestamp(): string {
  return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
}

// =============================================================================
// Lifetimes
// =============================================================================

/** Gafaelfawr's `MINIMUM_LIFETIME` (five minutes), in seconds. */
export const DEV_GITHUB_MIN_LIFETIME_SECONDS = 5 * 60;

/**
 * The configured cap on a project's maximum lifetime, in seconds: six hours,
 * the default of Gafaelfawr's `config.githubTokenExchange.maxLifetime`.
 */
export const DEV_GITHUB_MAX_LIFETIME_SECONDS = 6 * 60 * 60;

/** Gafaelfawr's `GITHUB_PROJECT_DEFAULT_LIFETIME` (one hour), in seconds. */
export const DEV_GITHUB_DEFAULT_LIFETIME_SECONDS = 60 * 60;

const ISO_DURATION_PATTERN =
  /^P(?:(\d+(?:\.\d+)?)Y)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)W)?(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/;

/**
 * Parse an ISO 8601 duration into seconds, or return null if it is not one.
 *
 * Accepts what Pydantic accepts for a `timedelta`, counting a year as 365 days
 * and a month as 30, as Pydantic does. A bare `P` or `PT` names no duration.
 */
export function parseIsoDuration(value: string): number | null {
  const match = ISO_DURATION_PATTERN.exec(value);
  if (!match || value === 'P' || value.endsWith('T')) {
    return null;
  }
  const [years, months, weeks, days, hours, minutes, seconds] = match
    .slice(1)
    .map((part) => (part === undefined ? 0 : Number(part)));
  const totalDays = years * 365 + months * 30 + weeks * 7 + days;
  return totalDays * 86400 + hours * 3600 + minutes * 60 + seconds;
}

/**
 * Format seconds as an ISO 8601 duration, as Pydantic serializes a
 * `timedelta`: days, then a time part of hours, minutes and seconds, leaving
 * out any zero component (`PT1H`, `PT1H30M`, `P1DT5S`).
 */
export function formatIsoDuration(totalSeconds: number): string {
  const rounded = Math.round(totalSeconds);
  const days = Math.floor(rounded / 86400);
  const hours = Math.floor((rounded % 86400) / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const seconds = rounded % 60;

  const datePart = days ? `${days}D` : '';
  const timePart = `${hours ? `${hours}H` : ''}${minutes ? `${minutes}M` : ''}${seconds ? `${seconds}S` : ''}`;
  if (!datePart && !timePart) {
    return 'PT0S';
  }
  return `P${datePart}${timePart ? `T${timePart}` : ''}`;
}

/**
 * Read a request's `max_lifetime`, which Gafaelfawr takes as a number of
 * seconds or an ISO 8601 duration, as seconds.
 *
 * @returns Seconds, or `null` / `undefined` when the field is null / absent
 * @throws DevGitHubApiError 422 when the value is neither
 */
function parseMaxLifetimeInput(value: unknown): number | null | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (value === null) {
    return null;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  const seconds = typeof value === 'string' ? parseIsoDuration(value) : null;
  if (seconds === null) {
    throw new DevGitHubApiError(
      422,
      'time_delta_parsing',
      'Input should be a valid timedelta',
      ['body', 'max_lifetime']
    );
  }
  return seconds;
}

/**
 * Apply Gafaelfawr's default and limits to a project's maximum lifetime.
 *
 * @param seconds - The requested lifetime in seconds, if any
 * @returns The lifetime as the ISO 8601 duration a project reports
 * @throws DevGitHubApiError 422 `invalid_max_lifetime` below five minutes or
 *   above the six-hour cap
 */
export function resolveMaxLifetime(seconds: number | null | undefined): string {
  const lifetime = seconds ?? DEV_GITHUB_DEFAULT_LIFETIME_SECONDS;
  if (lifetime < DEV_GITHUB_MIN_LIFETIME_SECONDS) {
    throw new DevGitHubApiError(
      422,
      'invalid_max_lifetime',
      `max_lifetime must be at least ${DEV_GITHUB_MIN_LIFETIME_SECONDS}s`,
      ['body', 'max_lifetime']
    );
  }
  if (lifetime > DEV_GITHUB_MAX_LIFETIME_SECONDS) {
    throw new DevGitHubApiError(
      422,
      'invalid_max_lifetime',
      `max_lifetime must be at most ${DEV_GITHUB_MAX_LIFETIME_SECONDS}s`,
      ['body', 'max_lifetime']
    );
  }
  return formatIsoDuration(lifetime);
}

// =============================================================================
// Scopes and usernames
// =============================================================================

/**
 * Refuse the scopes Gafaelfawr never grants a GitHub project: the reserved
 * `admin:` scopes, and the `user:` scopes, which would let a minted token
 * outlive the project's maximum lifetime.
 *
 * Unlike Gafaelfawr, the mock does not refuse scopes it does not know: the dev
 * login-info scope list is short and does not include every scope the seeded
 * projects carry.
 *
 * @throws DevGitHubApiError 422 `invalid_scopes`
 */
export function validateGitHubProjectScopes(scopes: string[]): void {
  const reserved = normalizeScopes(
    scopes.filter(
      (scope) => scope.startsWith('admin:') || scope.startsWith('user:')
    )
  );
  if (reserved.length > 0) {
    throw new DevGitHubApiError(
      422,
      'invalid_scopes',
      `Reserved scopes not allowed: ${reserved.join(', ')}`,
      ['body', 'scopes']
    );
  }
}

/** Scopes as Gafaelfawr serializes them: de-duplicated and sorted. */
export function normalizeScopes(scopes: string[]): string[] {
  return [...new Set(scopes)].sort();
}

/**
 * Derive a project's bot username from its repository, as
 * `bot-gh-<owner>-<repo>`: lowercased, with each run of characters other than
 * letters and digits replaced by one hyphen and hyphens trimmed from the ends.
 *
 * Checking that no project for another repository already has the name is the
 * store's job, since it needs the registry.
 *
 * @throws DevGitHubApiError 422 `invalid_username` when the result is not a
 *   valid username (in practice, longer than 64 characters)
 */
export function deriveGitHubBotUsername(repository: string): string {
  const slug = repository
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const derived = `bot-gh-${slug}`;
  if (derived.length > 64 || !GITHUB_BOT_USERNAME_PATTERN.test(derived)) {
    throw new DevGitHubApiError(
      422,
      'invalid_username',
      `Username ${derived} derived from ${repository} is not a valid username, provide an explicit username`,
      ['body', 'username']
    );
  }
  return derived;
}

// =============================================================================
// Repository lookup
// =============================================================================

/**
 * A repository the mock's stand-in for GitHub reports as missing, so the
 * 422 `unknown_repository` path can be exercised. Compared case-insensitively.
 */
export const DEV_UNKNOWN_GITHUB_REPOSITORY = 'lsst-sqre/does-not-exist';

/** What Gafaelfawr learns about a repository from GitHub. */
export type DevGitHubRepository = {
  /** `owner/name` as GitHub spells it */
  full_name: string;
  id: number;
  owner_id: number;
};

/** The seeded repositories, by lowercased name. */
const KNOWN_REPOSITORIES = new Map<string, DevGitHubRepository>(
  mockGitHubProjects.map((project) => [
    project.repository.toLowerCase(),
    {
      full_name: project.repository,
      id: project.repository_id,
      owner_id: project.repository_owner_id,
    },
  ])
);

/** The owners of the seeded projects and templates, by lowercased login. */
const KNOWN_OWNERS = new Map<string, GitHubOwner>([
  ...mockGitHubProjects.map((project): [string, GitHubOwner] => {
    const name = project.repository.split('/')[0];
    return [name.toLowerCase(), { name, id: project.repository_owner_id }];
  }),
  ...mockGitHubProjectTemplates.flatMap((template) =>
    template.owners.map((owner): [string, GitHubOwner] => [
      owner.name.toLowerCase(),
      { ...owner },
    ])
  ),
]);

/** 32-bit FNV-1a, for ids that stay the same across dev sessions. */
function stableHash(text: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Look a repository up as Gafaelfawr does on GitHub, to pin its ids.
 *
 * A seeded repository answers with its seeded spelling and ids. Any other
 * repository gets ids derived from its lowercased name, so the same repository
 * always pins the same ids, and its owner keeps the id of a seeded owner of
 * that name.
 *
 * @throws DevGitHubApiError 422 `unknown_repository` for
 *   {@link DEV_UNKNOWN_GITHUB_REPOSITORY}
 */
export function lookupDevGitHubRepository(
  repository: string
): DevGitHubRepository {
  const key = repository.toLowerCase();
  if (key === DEV_UNKNOWN_GITHUB_REPOSITORY) {
    throw new DevGitHubApiError(
      422,
      'unknown_repository',
      `Repository ${repository} not found or not public`,
      ['body', 'repository']
    );
  }
  const known = KNOWN_REPOSITORIES.get(key);
  if (known) {
    return { ...known };
  }
  return {
    full_name: repository,
    id: 600_000_000 + (stableHash(`repository:${key}`) % 100_000_000),
    owner_id: devGitHubOwnerId(repository.split('/')[0]),
  };
}

/**
 * The id the mock's stand-in for GitHub gives an owner: a seeded owner's own
 * id, otherwise one derived from the lowercased login. Repository and owner
 * lookups share it, so a repository's `owner_id` always equals the id a
 * template pins for its owner, as on GitHub.
 */
function devGitHubOwnerId(owner: string): number {
  const key = owner.toLowerCase();
  return (
    KNOWN_OWNERS.get(key)?.id ??
    90_000_000 + (stableHash(`owner:${key}`) % 10_000_000)
  );
}

/**
 * An owner the mock's stand-in for GitHub reports as missing, so the 422
 * `unknown_owner` path of the template routes can be exercised. Compared
 * case-insensitively.
 */
export const DEV_UNKNOWN_GITHUB_OWNER = 'no-such-owner';

/**
 * Look an owner (organization or user) up as Gafaelfawr does on GitHub, to pin
 * its id on a template.
 *
 * A seeded owner answers with its seeded spelling and id. Any other owner keeps
 * the spelling given, with an id derived from its lowercased login, the same
 * id {@link lookupDevGitHubRepository} reports as the `owner_id` of its
 * repositories.
 *
 * @throws DevGitHubApiError 422 `unknown_owner` for
 *   {@link DEV_UNKNOWN_GITHUB_OWNER}
 */
export function lookupDevGitHubOwner(owner: string): GitHubOwner {
  const key = owner.toLowerCase();
  if (key === DEV_UNKNOWN_GITHUB_OWNER) {
    throw new DevGitHubApiError(
      422,
      'unknown_owner',
      `GitHub owner ${owner} not found`,
      ['body', 'owners']
    );
  }
  const known = KNOWN_OWNERS.get(key);
  return known ? { ...known } : { name: owner, id: devGitHubOwnerId(owner) };
}

// =============================================================================
// Constraint overlap
// =============================================================================

/** The fields that decide whether two projects can match the same token. */
export type GitHubProjectConstraints = Pick<
  GitHubProject,
  'repository' | 'workflow' | 'environment' | 'ref'
>;

const WORKFLOWS_DIR = '.github/workflows/';

/**
 * Split a workflow constraint into its `owner/repo` part (null when relative
 * to the project repository) and its path, as Gafaelfawr's `_split_workflow`.
 */
function splitWorkflow(workflow: string): [string | null, string] {
  if (workflow.startsWith('.github/')) {
    return [null, workflow];
  }
  const [owner, repo = '', ...rest] = workflow.split('/');
  return [`${owner}/${repo}`, rest.join('/')];
}

/**
 * A workflow constraint as the full path in a `job_workflow_ref` claim, with
 * the repository part lowercased, so two spellings of one workflow compare
 * equal.
 */
function workflowPath(repository: string, workflow: string): string {
  const [workflowRepository, path] = splitWorkflow(workflow);
  return `${(workflowRepository ?? repository).toLowerCase()}/${path}`;
}

/** Whether two ref constraints could match the same ref. */
function refsOverlap(a: string, b: string): boolean {
  return (
    a === b ||
    (a.endsWith('/') && b.startsWith(a)) ||
    (b.endsWith('/') && a.startsWith(b))
  );
}

/**
 * Whether a GitHub Actions ID token could match both projects, as
 * Gafaelfawr's `GitHubProject.overlaps`: the repositories are the same
 * (case-insensitively) and, for each of workflow, environment and ref, either
 * side is unset, the values are equal, or one ref is a prefix of the other.
 */
export function githubProjectsOverlap(
  a: GitHubProjectConstraints,
  b: GitHubProjectConstraints
): boolean {
  if (a.repository.toLowerCase() !== b.repository.toLowerCase()) {
    return false;
  }
  if (
    a.workflow &&
    b.workflow &&
    workflowPath(a.repository, a.workflow) !==
      workflowPath(b.repository, b.workflow)
  ) {
    return false;
  }
  if (a.environment && b.environment && a.environment !== b.environment) {
    return false;
  }
  return !(a.ref && b.ref && !refsOverlap(a.ref, b.ref));
}

// =============================================================================
// Templates
// =============================================================================

/**
 * Check a template allows provisioning a repository, as Gafaelfawr's
 * `_check_repository_allowed`.
 *
 * The repository's owner must be one of the template's owners, by name
 * (case-insensitively) and by pinned id, and the repository name, without its
 * owner, must match the whole repository pattern case-insensitively, if the
 * template has one. As in Gafaelfawr, the messages say which check failed
 * without disclosing the template's owners or pattern.
 *
 * The pattern is a Python regular expression in Gafaelfawr; the mock runs it
 * as a JavaScript one, which agrees for the patterns templates use.
 *
 * @throws DevGitHubApiError 422 `repository_not_allowed`
 */
export function checkRepositoryAllowedByTemplate(
  template: Pick<
    GitHubProjectTemplate,
    'name' | 'owners' | 'repository_pattern'
  >,
  repository: DevGitHubRepository
): void {
  const [owner, name] = repository.full_name.split('/');
  const ownerAllowed = template.owners.some(
    (allowed) =>
      allowed.name.toLowerCase() === owner.toLowerCase() &&
      allowed.id === repository.owner_id
  );
  if (!ownerAllowed) {
    throw new DevGitHubApiError(
      422,
      'repository_not_allowed',
      `Owner ${owner} of repository ${repository.full_name} is not allowed by GitHub project template ${template.name}`,
      ['body', 'repository']
    );
  }
  const pattern = template.repository_pattern;
  if (pattern && !new RegExp(`^(?:${pattern})$`, 'i').test(name)) {
    throw new DevGitHubApiError(
      422,
      'repository_not_allowed',
      `Name ${name} of repository ${repository.full_name} does not match the repository pattern of GitHub project template ${template.name}`,
      ['body', 'repository']
    );
  }
}

// =============================================================================
// Request bodies
// =============================================================================

/** A create body as the store takes it, with `max_lifetime` in seconds. */
export type DevGitHubProjectCreate = Omit<
  GitHubProjectCreate,
  'max_lifetime'
> & { max_lifetime?: number | null };

/** An update body as the store takes it, with `max_lifetime` in seconds. */
export type DevGitHubProjectUpdate = Omit<
  GitHubProjectUpdate,
  'max_lifetime'
> & { max_lifetime?: number };

/** A template create body as the store takes it, `max_lifetime` in seconds. */
export type DevGitHubProjectTemplateCreate = Omit<
  GitHubProjectTemplateCreate,
  'max_lifetime'
> & { max_lifetime?: number | null };

/** A template update body as the store takes it, `max_lifetime` in seconds. */
export type DevGitHubProjectTemplateUpdate = Omit<
  GitHubProjectTemplateUpdate,
  'max_lifetime'
> & { max_lifetime?: number };

// `max_lifetime` is read separately because Gafaelfawr takes it as seconds or
// an ISO 8601 duration, while the client schemas only model the seconds the
// client sends.
const CreateBodySchema = GitHubProjectCreateSchema.omit({ max_lifetime: true });
const UpdateBodySchema = GitHubProjectUpdateSchema.omit({ max_lifetime: true });
const TemplateCreateBodySchema = GitHubProjectTemplateCreateSchema.omit({
  max_lifetime: true,
});
const TemplateUpdateBodySchema = GitHubProjectTemplateUpdateSchema.omit({
  max_lifetime: true,
});

/** Fields Gafaelfawr's project update model refuses to set to null. */
const NON_NULLABLE_UPDATE_FIELDS = [
  'repository',
  'scopes',
  'max_lifetime',
  'enabled',
] as const;

/** Fields Gafaelfawr's template update model refuses to set to null. */
const NON_NULLABLE_TEMPLATE_UPDATE_FIELDS = [
  'owners',
  'scopes',
  'max_lifetime',
  'enabled',
] as const;

/** A Pydantic-style `value_error` for a request field. */
function valueError(message: string, loc: (string | number)[]) {
  return new DevGitHubApiError(422, 'value_error', `Value error, ${message}`, [
    'body',
    ...loc,
  ]);
}

/**
 * Check a workflow constraint has one of the two forms Gafaelfawr accepts:
 * `.github/workflows/<file>` or `<owner>/<repo>/.github/workflows/<file>`.
 */
function validateWorkflow(workflow: string | null | undefined): void {
  if (!workflow) {
    return;
  }
  if (workflow.includes('@')) {
    throw valueError('workflow must be a file path without a ref', [
      'workflow',
    ]);
  }
  const [repository, path] = splitWorkflow(workflow);
  const file = path.startsWith(WORKFLOWS_DIR)
    ? path.slice(WORKFLOWS_DIR.length)
    : '';
  if (
    (repository !== null && !GITHUB_REPOSITORY_PATTERN.test(repository)) ||
    !file ||
    file.includes('/')
  ) {
    throw valueError(
      `workflow must be ${WORKFLOWS_DIR}<file> or <owner>/<repo>/${WORKFLOWS_DIR}<file>, not '${workflow}'`,
      ['workflow']
    );
  }
}

/** Throw the first issue of a failed parse as Gafaelfawr's 422. */
function throwSchemaError(
  issues: { code: string; message: string; path: PropertyKey[] }[]
): never {
  const issue = issues[0];
  throw new DevGitHubApiError(
    422,
    issue?.code ?? 'value_error',
    issue?.message ?? 'Invalid request body',
    [
      'body',
      ...(issue?.path ?? []).filter(
        (segment): segment is string | number => typeof segment !== 'symbol'
      ),
    ]
  );
}

/** Whether a parsed JSON body is an object whose fields can be read. */
function isRecord(body: unknown): body is Record<string, unknown> {
  return typeof body === 'object' && body !== null && !Array.isArray(body);
}

/**
 * Validate a `POST /github/projects` body as Gafaelfawr's
 * `GitHubProjectCreate` model does.
 *
 * @returns The body, with `max_lifetime` in seconds
 * @throws DevGitHubApiError 422 at the first offending field
 */
export function parseDevGitHubProjectCreate(
  body: unknown
): DevGitHubProjectCreate {
  const result = CreateBodySchema.safeParse(body);
  if (!result.success) {
    throwSchemaError(result.error.issues);
  }
  const max_lifetime = parseMaxLifetimeInput(
    isRecord(body) ? body.max_lifetime : undefined
  );
  validateWorkflow(result.data.workflow);
  return max_lifetime === undefined
    ? result.data
    : { ...result.data, max_lifetime };
}

/**
 * Validate a `PATCH /github/projects/{id}` body as Gafaelfawr's
 * `GitHubProjectUpdate` model does. Fields left out stay out, so the store
 * changes only the fields present.
 *
 * @returns The body, with `max_lifetime` in seconds
 * @throws DevGitHubApiError 422 at the first offending field, or for null in a
 *   field that may only be changed
 */
export function parseDevGitHubProjectUpdate(
  body: unknown
): DevGitHubProjectUpdate {
  const result = UpdateBodySchema.safeParse(body);
  if (!result.success) {
    throwSchemaError(result.error.issues);
  }
  const fields = isRecord(body) ? body : {};
  const max_lifetime = parseMaxLifetimeInput(fields.max_lifetime);
  rejectNullFields(fields, NON_NULLABLE_UPDATE_FIELDS);
  validateWorkflow(result.data.workflow);
  return max_lifetime === undefined || max_lifetime === null
    ? result.data
    : { ...result.data, max_lifetime };
}

/**
 * Refuse null in an update field that may only be changed, as the
 * `_reject_null_required_fields` validators of Gafaelfawr's update models.
 *
 * @throws DevGitHubApiError 422 `value_error` for the first such field
 */
function rejectNullFields(
  fields: Record<string, unknown>,
  names: readonly string[]
): void {
  for (const name of names) {
    if (name in fields && fields[name] === null) {
      throw valueError(`${name} may not be null`, []);
    }
  }
}

/**
 * Refuse a template owner list naming one owner twice, compared
 * case-insensitively since GitHub logins are, as Gafaelfawr's
 * `_validate_owners`.
 *
 * @throws DevGitHubApiError 422 `value_error` at `owners`
 */
function validateOwners(owners: string[] | null | undefined): void {
  const seen = new Set<string>();
  for (const owner of owners ?? []) {
    if (seen.has(owner.toLowerCase())) {
      throw valueError(`Duplicate owner ${owner}`, ['owners']);
    }
    seen.add(owner.toLowerCase());
  }
}

/**
 * Refuse a repository pattern that is not a regular expression, as
 * Gafaelfawr's `_validate_repository_pattern` (which compiles it as Python's
 * `re` does; the mock compiles it as JavaScript).
 *
 * @throws DevGitHubApiError 422 `value_error` at `repository_pattern`
 */
function validateRepositoryPattern(pattern: string | null | undefined): void {
  if (!pattern) {
    return;
  }
  try {
    RegExp(pattern);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw valueError(
      `repository_pattern is not a valid regular expression: ${reason}`,
      ['repository_pattern']
    );
  }
}

/**
 * Validate a `POST /github/project-templates` body as Gafaelfawr's
 * `GitHubProjectTemplateCreate` model does.
 *
 * @returns The body, with `max_lifetime` in seconds
 * @throws DevGitHubApiError 422 at the first offending field
 */
export function parseDevGitHubProjectTemplateCreate(
  body: unknown
): DevGitHubProjectTemplateCreate {
  const result = TemplateCreateBodySchema.safeParse(body);
  if (!result.success) {
    throwSchemaError(result.error.issues);
  }
  const max_lifetime = parseMaxLifetimeInput(
    isRecord(body) ? body.max_lifetime : undefined
  );
  validateOwners(result.data.owners);
  validateRepositoryPattern(result.data.repository_pattern);
  validateWorkflow(result.data.workflow);
  return max_lifetime === undefined
    ? result.data
    : { ...result.data, max_lifetime };
}

/**
 * Validate a `PATCH /github/project-templates/{name}` body as Gafaelfawr's
 * `GitHubProjectTemplateUpdate` model does. Fields left out stay out, so the
 * store changes only the fields present. A `name` is dropped, as Gafaelfawr
 * ignores it: a template's name cannot be changed.
 *
 * @returns The body, with `max_lifetime` in seconds
 * @throws DevGitHubApiError 422 at the first offending field, or for null in a
 *   field that may only be changed
 */
export function parseDevGitHubProjectTemplateUpdate(
  body: unknown
): DevGitHubProjectTemplateUpdate {
  const result = TemplateUpdateBodySchema.safeParse(body);
  if (!result.success) {
    throwSchemaError(result.error.issues);
  }
  const fields = isRecord(body) ? body : {};
  const max_lifetime = parseMaxLifetimeInput(fields.max_lifetime);
  rejectNullFields(fields, NON_NULLABLE_TEMPLATE_UPDATE_FIELDS);
  validateOwners(result.data.owners);
  validateRepositoryPattern(result.data.repository_pattern);
  validateWorkflow(result.data.workflow);
  return max_lifetime === undefined || max_lifetime === null
    ? result.data
    : { ...result.data, max_lifetime };
}

/**
 * Validate a `POST /github/project-templates/{name}/projects` body as
 * Gafaelfawr's `GitHubProjectProvision` model does. Any other field is
 * dropped, since the template fixes everything but the repository and the
 * descriptive fields.
 *
 * @throws DevGitHubApiError 422 at the first offending field
 */
export function parseDevGitHubProjectProvision(
  body: unknown
): GitHubProjectProvision {
  const result = GitHubProjectProvisionSchema.safeParse(body);
  if (!result.success) {
    throwSchemaError(result.error.issues);
  }
  return result.data;
}
