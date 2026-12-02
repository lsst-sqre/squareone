/**
 * The values of the GitHub project form, and their conversion to the bodies
 * Gafaelfawr's GitHub project routes take.
 */
import type {
  Scope as GafaelfawrScope,
  GitHubProjectCreate,
} from '@lsst-sqre/gafaelfawr-client';

import { parseGroups } from '../tokens/serviceTokenMetadata';
import {
  DEFAULT_LIFETIME,
  type LifetimeValue,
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

/** A scope the form offers, with the description shown beside it. */
export type GitHubProjectScopeOption = { name: string; description: string };

/**
 * The scopes a GitHub project may be given, from login-info's
 * `config.scopes`: every configured scope except the `admin:` scopes, which
 * Gafaelfawr reserves, and the `user:` scopes, which would let a minted token
 * create tokens that outlive it. The list may be empty.
 */
export function githubProjectScopeOptions(
  scopes: GafaelfawrScope[]
): GitHubProjectScopeOption[] {
  return scopes
    .filter(
      (scope) =>
        !scope.name.startsWith('admin:') && !scope.name.startsWith('user:')
    )
    .map(({ name, description }) => ({ name, description }));
}
