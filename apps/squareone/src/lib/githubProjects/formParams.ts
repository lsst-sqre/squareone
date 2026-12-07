/**
 * Seeding the GitHub project and template forms from URL query parameters, so
 * that a link can open a registration page with values filled in.
 *
 * Parameters carry the API's field names. A value that cannot be parsed is
 * ignored, leaving its field at the form's default, and so is any parameter a
 * parser does not read.
 */
import { parseGroups, validateIdField } from '../tokens/serviceTokenMetadata';
import type { GitHubProjectFormValues } from './formValues';
import {
  type LifetimeValue,
  lifetimeFromSeconds,
  parseIsoDuration,
} from './lifetime';
import type { GitHubProjectTemplateFormValues } from './templateFormValues';

/**
 * The subset of `URLSearchParams` the parsers read, so they accept both
 * `URLSearchParams` and Next.js's `ReadonlyURLSearchParams`.
 */
export type SearchParamsReader = Pick<URLSearchParams, 'get' | 'getAll'>;

/** Form values a link can seed; a field it does not set is absent. */
export type GitHubProjectFormSeed = Partial<GitHubProjectFormValues>;

/**
 * The fields the project and template forms share, which
 * {@link parseSharedFormParams} seeds.
 */
export type SharedFormSeed = Pick<
  GitHubProjectFormSeed,
  | 'description'
  | 'workflow'
  | 'environment'
  | 'ref'
  | 'scopes'
  | 'max_lifetime'
  | 'uid'
  | 'gid'
  | 'groups'
>;

/**
 * A text parameter, trimmed, or undefined when it is absent or blank.
 */
export function textParam(
  searchParams: SearchParamsReader,
  name: string
): string | undefined {
  const value = searchParams.get(name)?.trim();
  return value ? value : undefined;
}

/**
 * A comma-separated list parameter (repeated parameters are joined), with each
 * entry trimmed and empty and repeated entries dropped, or undefined when no
 * entry is left.
 */
export function listParam(
  searchParams: SearchParamsReader,
  name: string
): string[] | undefined {
  const entries = searchParams
    .getAll(name)
    .flatMap((value) => value.split(','))
    .map((entry) => entry.trim())
    .filter((entry) => entry !== '');
  return entries.length > 0 ? [...new Set(entries)] : undefined;
}

/**
 * A lifetime parameter as the lifetime control's value: a whole number of
 * seconds or an ISO 8601 duration, as Gafaelfawr accepts, that names at least
 * one whole second. A preset opens as that preset and anything else as Custom
 * ({@link lifetimeFromSeconds}). Returns undefined for a value that is not
 * such a lifetime.
 */
export function lifetimeParam(
  searchParams: SearchParamsReader,
  name: string
): LifetimeValue | undefined {
  const value = textParam(searchParams, name);
  if (value === undefined) {
    return undefined;
  }
  const seconds = /^\d+$/.test(value)
    ? Number.parseInt(value, 10)
    : parseIsoDuration(value);
  if (seconds === null || !Number.isInteger(seconds) || seconds < 1) {
    return undefined;
  }
  return lifetimeFromSeconds(seconds);
}

/**
 * A UID or GID parameter as the identity field's text, or undefined unless it
 * is a positive integer.
 */
function idParam(
  searchParams: SearchParamsReader,
  name: string
): string | undefined {
  const value = textParam(searchParams, name);
  return value !== undefined && validateIdField(value, name) === null
    ? value
    : undefined;
}

/**
 * A comma-separated `groups` parameter of `name:id` entries as the groups
 * field's text, one entry per line. Malformed entries are dropped; returns
 * undefined when none is left.
 */
function groupsParam(
  searchParams: SearchParamsReader,
  name: string
): string | undefined {
  const groups = parseGroups(searchParams.get(name) ?? '');
  return groups.length > 0
    ? groups.map((group) => `${group.name}:${group.id}`).join('\n')
    : undefined;
}

/** The text fields both forms share, seeded verbatim when set. */
const SHARED_TEXT_FIELDS = [
  'description',
  'workflow',
  'environment',
  'ref',
] as const;

/** The text fields only the project form has, seeded verbatim when set. */
const PROJECT_TEXT_FIELDS = ['repository', 'username'] as const;

/**
 * Parse the search parameters for the fields the project and template forms
 * share: `description`, `workflow`, `environment` and `ref` (trimmed text),
 * `scopes` (comma-separated), `max_lifetime` (seconds or ISO 8601), `uid` and
 * `gid` (positive integers) and `groups` (comma-separated `name:id`).
 */
export function parseSharedFormParams(
  searchParams: SearchParamsReader
): SharedFormSeed {
  const seed: SharedFormSeed = {};
  for (const field of SHARED_TEXT_FIELDS) {
    const value = textParam(searchParams, field);
    if (value !== undefined) {
      seed[field] = value;
    }
  }

  const scopes = listParam(searchParams, 'scopes');
  if (scopes) {
    seed.scopes = scopes;
  }

  const maxLifetime = lifetimeParam(searchParams, 'max_lifetime');
  if (maxLifetime) {
    seed.max_lifetime = maxLifetime;
  }

  for (const field of ['uid', 'gid'] as const) {
    const id = idParam(searchParams, field);
    if (id !== undefined) {
      seed[field] = id;
    }
  }

  const groups = groupsParam(searchParams, 'groups');
  if (groups !== undefined) {
    seed.groups = groups;
  }

  return seed;
}

/**
 * Restrict a seed's scopes to those the form offers.
 *
 * A link can name any scope, but the form offers checkboxes only for its scope
 * options, so any other scope would sit in the form unseen, unremovable and
 * sent with the request. This keeps the offered scopes, in the link's order,
 * and reports the rest as `droppedScopes` for the page to name. The seed's
 * `scopes` is left out when no scope survives, so the form keeps its default.
 */
export function restrictToOfferedScopes<T extends { scopes?: string[] }>(
  seed: T,
  options: readonly { name: string }[]
): { seed: T; droppedScopes: string[] } {
  const { scopes: requested = [], ...rest } = seed;
  const offered = new Set(options.map((option) => option.name));
  const scopes = requested.filter((scope) => offered.has(scope));
  const droppedScopes = requested.filter((scope) => !offered.has(scope));
  return {
    seed: (scopes.length > 0 ? { ...rest, scopes } : rest) as T,
    droppedScopes,
  };
}

/**
 * Parse `/admin/github-projects/new`'s search parameters into initial values
 * for the GitHub project form: the shared fields
 * ({@link parseSharedFormParams}) plus `repository`, `username` and
 * `requested_by`.
 *
 * `requested_by` is seeded even when blank, so that a link can override the
 * page's prefill of the signed-in admin, including by clearing it. The
 * `template` parameter is not a form field and is not read here.
 */
export function parseGitHubProjectFormParams(
  searchParams: SearchParamsReader
): GitHubProjectFormSeed {
  const seed: GitHubProjectFormSeed = parseSharedFormParams(searchParams);
  for (const field of PROJECT_TEXT_FIELDS) {
    const value = textParam(searchParams, field);
    if (value !== undefined) {
      seed[field] = value;
    }
  }

  const requestedBy = searchParams.get('requested_by');
  if (requestedBy !== null) {
    seed.requested_by = requestedBy.trim();
  }

  return seed;
}

/** Template form values a link can seed; a field it does not set is absent. */
export type GitHubProjectTemplateFormSeed =
  Partial<GitHubProjectTemplateFormValues>;

/**
 * Parse `/admin/github-projects/templates/new`'s search parameters into
 * initial values for the GitHub project template form: the shared fields
 * ({@link parseSharedFormParams}) plus `name` and `repository_pattern`
 * (trimmed text) and `owners` (comma-separated, as `scopes`), which seeds the
 * owners field one owner per line.
 */
export function parseGitHubProjectTemplateFormParams(
  searchParams: SearchParamsReader
): GitHubProjectTemplateFormSeed {
  const seed: GitHubProjectTemplateFormSeed =
    parseSharedFormParams(searchParams);
  for (const field of ['name', 'repository_pattern'] as const) {
    const value = textParam(searchParams, field);
    if (value !== undefined) {
      seed[field] = value;
    }
  }

  const owners = listParam(searchParams, 'owners');
  if (owners) {
    seed.owners = owners.join('\n');
  }

  return seed;
}
