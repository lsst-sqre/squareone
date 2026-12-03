// In-memory dev store for Gafaelfawr's GitHub project templates.
//
// Backs the dev mocks of the template and provisioning routes
// (`/auth/api/v1/github/project-templates*`) so the template pages and the
// "register from a template" form work in `pnpm dev` without a Gafaelfawr that
// has token exchange enabled.
//
// Seeds from the shared `mockGitHubProjectTemplates` fixtures in
// `@lsst-sqre/gafaelfawr-client`: the enabled `technote` template the seeded
// technote projects were provisioned from, an enabled `times-square` template
// and a disabled `legacy-docs` template, neither with projects. Provisioning
// creates projects in the projects store (`githubProjectsStore.ts`), which
// also answers whether a template is in use. The rules each write must pass
// are in `githubProjectRules.ts`. Colocated with the rest of the dev tooling
// so it never reaches the production build.

import { isDeepStrictEqual } from 'node:util';
import {
  type GitHubOwner,
  type GitHubProject,
  type GitHubProjectProvision,
  type GitHubProjectTemplate,
  mockGitHubProjectTemplates,
} from '@lsst-sqre/gafaelfawr-client';

import { parseIsoDuration } from '../githubProjects/lifetime';
import {
  checkRepositoryAllowedByTemplate,
  DevGitHubApiError,
  type DevGitHubProjectTemplateCreate,
  type DevGitHubProjectTemplateUpdate,
  devGitHubTimestamp,
  lookupDevGitHubOwner,
  lookupDevGitHubRepository,
  normalizeScopes,
  resolveMaxLifetime,
  validateGitHubProjectScopes,
} from './githubProjectRules';
import {
  addDevGitHubProject,
  getDevGitHubProjects,
} from './githubProjectsStore';

/** The result of provisioning: the project, and whether this call made it. */
export type DevGitHubProjectProvisionResult = {
  project: GitHubProject;
  created: boolean;
};

/** The seeded templates, with scopes sorted as Gafaelfawr returns them. */
function seedTemplates(): GitHubProjectTemplate[] {
  return structuredClone(mockGitHubProjectTemplates).map((template) => ({
    ...template,
    scopes: normalizeScopes(template.scopes),
  }));
}

let templates: GitHubProjectTemplate[] = seedTemplates();

/**
 * Pin the ids of a template's owners, as Gafaelfawr's `_resolve_owners`.
 *
 * Owners already on the template keep their stored name and id, so an edit
 * that re-sends an owner never re-pins it. Every other owner is looked up.
 *
 * @param names - Owner logins from the request, in the order given
 * @param existing - Owners already pinned on the template, if any
 * @throws DevGitHubApiError 422 `unknown_owner`
 */
function resolveOwners(
  names: string[],
  existing: GitHubOwner[]
): GitHubOwner[] {
  const pinned = new Map(
    existing.map((owner) => [owner.name.toLowerCase(), owner])
  );
  return names.map(
    (name) => pinned.get(name.toLowerCase()) ?? lookupDevGitHubOwner(name)
  );
}

/** Return every template, ordered by name, as Gafaelfawr lists them. */
export function getDevGitHubProjectTemplates(): GitHubProjectTemplate[] {
  return [...templates].sort((a, b) => a.name.localeCompare(b.name));
}

/** Return the template with the given name, or undefined if there is none. */
export function getDevGitHubProjectTemplate(
  name: string
): GitHubProjectTemplate | undefined {
  return templates.find((template) => template.name === name);
}

/**
 * Return the template with the given name, as Gafaelfawr's routes read it.
 *
 * @throws DevGitHubApiError 404 `not_found` if there is none
 */
export function readDevGitHubProjectTemplate(
  name: string
): GitHubProjectTemplate {
  const template = getDevGitHubProjectTemplate(name);
  if (!template) {
    throw new DevGitHubApiError(
      404,
      'not_found',
      `GitHub project template ${name} not found`
    );
  }
  return template;
}

/**
 * Create a template, as Gafaelfawr's `create_template`.
 *
 * Checks run in Gafaelfawr's order: scopes, lifetime (defaulting to one hour),
 * the owner lookups that pin their ids, then the name. Nothing is stored
 * unless every check passes.
 *
 * @param create - The validated create body (`max_lifetime` in seconds)
 * @param actor - Username recorded as `created_by` and `modified_by`
 * @returns The stored template
 * @throws DevGitHubApiError for any rule the template breaks, or 409
 *   `duplicate_template` for a name already in use
 */
export function addDevGitHubProjectTemplate(
  create: DevGitHubProjectTemplateCreate,
  actor: string
): GitHubProjectTemplate {
  validateGitHubProjectScopes(create.scopes);
  const max_lifetime = resolveMaxLifetime(create.max_lifetime);
  const owners = resolveOwners(create.owners, []);
  if (getDevGitHubProjectTemplate(create.name)) {
    throw new DevGitHubApiError(
      409,
      'duplicate_template',
      `GitHub project template ${create.name} already exists`,
      ['body', 'name']
    );
  }

  const timestamp = devGitHubTimestamp();
  const template: GitHubProjectTemplate = {
    name: create.name,
    description: create.description ?? null,
    owners,
    repository_pattern: create.repository_pattern ?? null,
    workflow: create.workflow ?? null,
    environment: create.environment ?? null,
    ref: create.ref ?? null,
    scopes: normalizeScopes(create.scopes),
    max_lifetime,
    uid: create.uid ?? null,
    gid: create.gid ?? null,
    groups: create.groups ?? null,
    enabled: create.enabled ?? true,
    created: timestamp,
    created_by: actor,
    modified: timestamp,
    modified_by: actor,
  };
  templates.push(template);
  return template;
}

/**
 * Change a template, as Gafaelfawr's `update_template`.
 *
 * Only the fields present change, and an optional field set to `null` is
 * cleared. A new owner list keeps the pinned ids of owners already on the
 * template and looks up the others. Projects already provisioned from the
 * template are not touched. An update that changes nothing returns the
 * template with its modification time and actor untouched.
 *
 * @param update - The validated update body (`max_lifetime` in seconds)
 * @param actor - Username recorded as `modified_by`
 * @returns The template as it now is
 * @throws DevGitHubApiError for any rule the change breaks, or 404
 *   `not_found`; scopes and the lifetime are checked before the template is
 *   looked up, as in Gafaelfawr
 */
export function updateDevGitHubProjectTemplate(
  name: string,
  update: DevGitHubProjectTemplateUpdate,
  actor: string
): GitHubProjectTemplate {
  if (update.scopes) {
    validateGitHubProjectScopes(update.scopes);
  }
  const max_lifetime =
    update.max_lifetime === undefined
      ? undefined
      : resolveMaxLifetime(update.max_lifetime);
  const old = readDevGitHubProjectTemplate(name);

  const changes: Partial<GitHubProjectTemplate> = {};
  for (const [field, value] of Object.entries(update)) {
    if (value !== undefined) {
      Object.assign(changes, { [field]: value });
    }
  }
  if (update.owners) {
    changes.owners = resolveOwners(update.owners, old.owners);
  }
  if (update.scopes) {
    changes.scopes = normalizeScopes(update.scopes);
  }
  if (max_lifetime !== undefined) {
    changes.max_lifetime = max_lifetime;
  }

  const candidate: GitHubProjectTemplate = { ...old, ...changes };
  if (isDeepStrictEqual(candidate, old)) {
    return old;
  }
  const updated: GitHubProjectTemplate = {
    ...candidate,
    modified: devGitHubTimestamp(),
    modified_by: actor,
  };
  templates = templates.map((template) =>
    template.name === name ? updated : template
  );
  return updated;
}

/**
 * Delete a template, as Gafaelfawr's `delete_template`. A template any project
 * records cannot be deleted, so the template a project names always exists.
 *
 * @throws DevGitHubApiError 404 `not_found`, or 409 `template_in_use` naming
 *   how many projects record the template
 */
export function deleteDevGitHubProjectTemplate(name: string): void {
  readDevGitHubProjectTemplate(name);
  const count = getDevGitHubProjects({ template: name }).length;
  if (count > 0) {
    const noun = count === 1 ? 'project' : 'projects';
    throw new DevGitHubApiError(
      409,
      'template_in_use',
      `GitHub project template ${name} is used by ${count} ${noun} and cannot be deleted, disable it instead`,
      ['path', 'name']
    );
  }
  templates = templates.filter((template) => template.name !== name);
}

/**
 * Provision a project from a template, as Gafaelfawr's `provision_project`.
 *
 * The template must exist and be enabled, and must allow the repository (by
 * owner and repository pattern). A project for the same repository that
 * records the same template is returned as is, since provisioners may retry.
 * Otherwise a project is created from the template's fields with the given
 * repository, description and requester, a derived username, and the
 * template recorded, under the projects store's usual username and overlap
 * checks.
 *
 * @param provision - The validated provisioning body
 * @param actor - Username recorded as the new project's `created_by` and
 *   `modified_by`
 * @returns The project, and whether this call created it
 * @throws DevGitHubApiError 404 `not_found`, 409 `template_disabled`, 422
 *   `unknown_repository` or `repository_not_allowed`, or any rule the new
 *   project breaks
 */
export function provisionDevGitHubProject(
  name: string,
  provision: GitHubProjectProvision,
  actor: string
): DevGitHubProjectProvisionResult {
  const template = readDevGitHubProjectTemplate(name);
  if (!template.enabled) {
    throw new DevGitHubApiError(
      409,
      'template_disabled',
      `GitHub project template ${name} is disabled`,
      ['path', 'name']
    );
  }
  const repository = lookupDevGitHubRepository(provision.repository);
  checkRepositoryAllowedByTemplate(template, repository);

  const [existing] = getDevGitHubProjects({
    repository: repository.full_name,
    template: name,
  });
  if (existing) {
    return { project: existing, created: false };
  }

  const project = addDevGitHubProject(
    {
      repository: provision.repository,
      description: provision.description,
      requested_by: provision.requested_by,
      workflow: template.workflow,
      environment: template.environment,
      ref: template.ref,
      scopes: template.scopes,
      max_lifetime: parseIsoDuration(template.max_lifetime),
      uid: template.uid,
      gid: template.gid,
      // Copied, so the project never shares the template's group records.
      groups: template.groups?.map((group) => ({ ...group })),
      enabled: true,
    },
    actor,
    { template: name }
  );
  return { project, created: true };
}

/** Reset the store to its seeded state. Primarily for tests. */
export function resetDevGitHubProjectTemplates(): void {
  templates = seedTemplates();
}
