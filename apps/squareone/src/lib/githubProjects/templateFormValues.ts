/**
 * The values of the GitHub project template form, and their conversion to the
 * bodies Gafaelfawr's project template routes take.
 */
import type { GitHubProjectTemplateCreate } from '@lsst-sqre/gafaelfawr-client';

import {
  type GitHubProjectSharedFormValues,
  toSharedCreateFields,
} from './formValues';
import { DEFAULT_LIFETIME } from './lifetime';

/**
 * What the GitHub project template form holds, as the admin entered it.
 *
 * Fields carry Gafaelfawr's snake_case names, as the project form's do, so an
 * error whose `loc` names a request field also names the form field it belongs
 * on. `owners` is the raw text of the owners field, one owner per line
 * ({@link parseTemplateOwners}). The workflow, environment, ref, scopes,
 * lifetime and identity fields are the project form's
 * ({@link GitHubProjectSharedFormValues}), since a template fixes them for
 * every project provisioned from it.
 */
export type GitHubProjectTemplateFormValues = GitHubProjectSharedFormValues & {
  name: string;
  owners: string;
  repository_pattern: string;
};

/** A field of {@link GitHubProjectTemplateFormValues}. */
export type GitHubProjectTemplateFormField =
  keyof GitHubProjectTemplateFormValues;

/** A blank form: no owners, no scopes and the one-hour default lifetime. */
export const EMPTY_GITHUB_PROJECT_TEMPLATE_FORM_VALUES: GitHubProjectTemplateFormValues =
  {
    name: '',
    description: '',
    owners: '',
    repository_pattern: '',
    workflow: '',
    environment: '',
    ref: '',
    scopes: [],
    max_lifetime: DEFAULT_LIFETIME,
    uid: '',
    gid: '',
    groups: '',
  };

/**
 * The owner names in the owners field, which takes one per line.
 *
 * Names are trimmed and blank lines dropped. Commas and spaces also separate
 * names, since no GitHub login contains either, so a pasted
 * `lsst-sqre, lsst-dm` reads as two owners.
 */
export function parseTemplateOwners(text: string): string[] {
  return text.split(/[\s,]+/).filter((owner) => owner !== '');
}

/**
 * The body of `POST /auth/api/v1/github/project-templates` for the form's
 * values.
 *
 * The name and the owners (one per line in the form, as bare names that
 * Gafaelfawr looks up on GitHub) are always sent, as are the scopes (possibly
 * none) and the maximum lifetime in seconds. The repository pattern is sent
 * only when set, so a blank one allows any repository name, and the other
 * fields as for a project ({@link toSharedCreateFields}).
 *
 * Expects values the form has validated.
 */
export function toGitHubProjectTemplateCreate(
  values: GitHubProjectTemplateFormValues
): GitHubProjectTemplateCreate {
  const body: GitHubProjectTemplateCreate = {
    name: values.name.trim(),
    owners: parseTemplateOwners(values.owners),
    ...toSharedCreateFields(values),
  };

  const repositoryPattern = values.repository_pattern.trim();
  if (repositoryPattern !== '') {
    body.repository_pattern = repositoryPattern;
  }

  return body;
}
