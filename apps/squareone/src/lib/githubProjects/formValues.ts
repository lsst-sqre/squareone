/**
 * The values of the GitHub project form, and their conversion to the bodies
 * Gafaelfawr's GitHub project routes take.
 */
import type {
  Scope as GafaelfawrScope,
  GitHubProject,
  GitHubProjectCreate,
  GitHubProjectUpdate,
} from '@lsst-sqre/gafaelfawr-client';

import { parseGroups } from '../tokens/serviceTokenMetadata';
import {
  DEFAULT_LIFETIME,
  type LifetimeValue,
  lifetimeFromIsoDuration,
  lifetimeToSeconds,
} from './lifetime';

/**
 * What the GitHub project form holds, as the admin entered it.
 *
 * Fields carry Gafaelfawr's snake_case names, so an error whose `loc` names a
 * request field also names the form field it belongs on. Text fields are the
 * raw input; {@link toGitHubProjectCreate} trims them and leaves out the blank
 * ones. `uid`, `gid` and `groups` are the raw strings of the identity inputs
 * (`groups` one `name:id` per line), as on the service-token form.
 */
export type GitHubProjectFormValues = {
  repository: string;
  description: string;
  requested_by: string;
  username: string;
  workflow: string;
  environment: string;
  ref: string;
  scopes: string[];
  max_lifetime: LifetimeValue;
  uid: string;
  gid: string;
  groups: string;
};

/** A field of {@link GitHubProjectFormValues}. */
export type GitHubProjectFormField = keyof GitHubProjectFormValues;

/** A blank form: no scopes and the one-hour default lifetime. */
export const EMPTY_GITHUB_PROJECT_FORM_VALUES: GitHubProjectFormValues = {
  repository: '',
  description: '',
  requested_by: '',
  username: '',
  workflow: '',
  environment: '',
  ref: '',
  scopes: [],
  max_lifetime: DEFAULT_LIFETIME,
  uid: '',
  gid: '',
  groups: '',
};

/** The optional text fields, sent when set and left out when blank. */
const OPTIONAL_TEXT_FIELDS = [
  'description',
  'requested_by',
  'username',
  'workflow',
  'environment',
  'ref',
] as const;

/** A positive integer typed into a UID or GID field, or null. */
function parseId(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }
  const id = Number.parseInt(trimmed, 10);
  return id >= 1 ? id : null;
}

/**
 * The body of `POST /auth/api/v1/github/projects` for the form's values.
 *
 * The repository, scopes (possibly none) and maximum lifetime, in seconds,
 * are always sent. Every other field is sent only when it is set, so a blank
 * bot username is derived by Gafaelfawr, blank constraints match anything,
 * and a cleared requested-by is recorded as unset.
 *
 * Expects values the form has validated; a custom lifetime that is not a
 * positive number is left out, so Gafaelfawr applies its default.
 */
export function toGitHubProjectCreate(
  values: GitHubProjectFormValues
): GitHubProjectCreate {
  const body: GitHubProjectCreate = {
    repository: values.repository.trim(),
    scopes: values.scopes,
  };

  for (const field of OPTIONAL_TEXT_FIELDS) {
    const value = values[field].trim();
    if (value !== '') {
      body[field] = value;
    }
  }

  const maxLifetime = lifetimeToSeconds(values.max_lifetime);
  if (maxLifetime !== null) {
    body.max_lifetime = maxLifetime;
  }

  const uid = parseId(values.uid);
  if (uid !== null) {
    body.uid = uid;
  }
  const gid = parseId(values.gid);
  if (gid !== null) {
    body.gid = gid;
  }
  const groups = parseGroups(values.groups);
  if (groups.length > 0) {
    body.groups = groups;
  }

  return body;
}

/**
 * The form values for an existing project, to seed the edit form with.
 *
 * Unset optional fields become blank inputs, the identity fields their input
 * strings (`groups` one `name:id` per line), and the ISO 8601 lifetime its
 * preset or, when it is not one, a custom amount, so the project saves back
 * unchanged.
 */
export function toGitHubProjectFormValues(
  project: GitHubProject
): GitHubProjectFormValues {
  return {
    repository: project.repository,
    description: project.description ?? '',
    requested_by: project.requested_by ?? '',
    username: project.username,
    workflow: project.workflow ?? '',
    environment: project.environment ?? '',
    ref: project.ref ?? '',
    scopes: [...project.scopes],
    max_lifetime:
      lifetimeFromIsoDuration(project.max_lifetime) ?? DEFAULT_LIFETIME,
    uid: project.uid ? String(project.uid) : '',
    gid: project.gid ? String(project.gid) : '',
    groups: (project.groups ?? [])
      .map((group) => `${group.name}:${group.id}`)
      .join('\n'),
  };
}

/** Whether two lists hold the same entries, in any order. */
function sameMembers(a: readonly string[], b: readonly string[]): boolean {
  const sortedA = [...new Set(a)].sort();
  const sortedB = [...new Set(b)].sort();
  return (
    sortedA.length === sortedB.length &&
    sortedA.every((entry, index) => entry === sortedB[index])
  );
}

/**
 * The body of `PATCH /auth/api/v1/github/projects/{id}` that changes a
 * project from what the edit form was seeded with (`initial`, from
 * {@link toGitHubProjectFormValues}) to what it holds now (`values`).
 *
 * Only the fields the admin changed are sent, so a field someone else changed
 * in the meantime is left alone. Values are compared as they would be sent:
 * text trimmed, scopes and groups in any order, the lifetime in seconds, the
 * UID and GID as numbers. A cleared optional field is sent as `null`, which
 * clears it; for the bot username that asks Gafaelfawr to derive it again
 * from the repository. The repository, scopes and lifetime cannot be cleared,
 * only changed.
 *
 * An empty body means there is nothing to save. Expects values the form has
 * validated; a custom lifetime that is not a positive number is left out.
 */
export function toGitHubProjectUpdate(
  initial: GitHubProjectFormValues,
  values: GitHubProjectFormValues
): GitHubProjectUpdate {
  const patch: GitHubProjectUpdate = {};

  const repository = values.repository.trim();
  if (repository !== initial.repository.trim()) {
    patch.repository = repository;
  }

  for (const field of OPTIONAL_TEXT_FIELDS) {
    const value = values[field].trim();
    if (value !== initial[field].trim()) {
      patch[field] = value === '' ? null : value;
    }
  }

  if (!sameMembers(values.scopes, initial.scopes)) {
    patch.scopes = values.scopes;
  }

  const maxLifetime = lifetimeToSeconds(values.max_lifetime);
  if (
    maxLifetime !== null &&
    maxLifetime !== lifetimeToSeconds(initial.max_lifetime)
  ) {
    patch.max_lifetime = maxLifetime;
  }

  for (const field of ['uid', 'gid'] as const) {
    const id = parseId(values[field]);
    if (id !== parseId(initial[field])) {
      patch[field] = id;
    }
  }

  const groups = parseGroups(values.groups);
  const groupEntries = (list: typeof groups) =>
    list.map((group) => `${group.name}:${group.id}`);
  if (
    !sameMembers(
      groupEntries(groups),
      groupEntries(parseGroups(initial.groups))
    )
  ) {
    patch.groups = groups.length > 0 ? groups : null;
  }

  return patch;
}

/** A scope the form offers, with the description shown beside it. */
export type GitHubProjectScopeOption = { name: string; description: string };

/** How a scope a project carries, but the environment does not list, is shown. */
const UNLISTED_SCOPE_DESCRIPTION = 'Not a configured scope in this environment';

/**
 * The scopes a GitHub project may be given, from login-info's
 * `config.scopes`: every configured scope except the `admin:` scopes, which
 * Gafaelfawr reserves, and the `user:` scopes, which would let a minted token
 * create tokens that outlive it. The list may be empty.
 *
 * When editing a project, pass its `current` scopes too: any of them the
 * environment does not offer is added at the end, so the admin can see it and
 * take it away rather than have it saved back unseen.
 */
export function githubProjectScopeOptions(
  scopes: GafaelfawrScope[],
  current: readonly string[] = []
): GitHubProjectScopeOption[] {
  const options = scopes
    .filter(
      (scope) =>
        !scope.name.startsWith('admin:') && !scope.name.startsWith('user:')
    )
    .map(({ name, description }) => ({ name, description }));
  const offered = new Set(options.map((option) => option.name));
  const unlisted = current
    .filter((name) => !offered.has(name))
    .map((name) => ({ name, description: UNLISTED_SCOPE_DESCRIPTION }));
  return [...options, ...unlisted];
}
