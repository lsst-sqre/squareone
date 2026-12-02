// In-memory dev store for Gafaelfawr's GitHub Actions token exchange projects.
//
// Backs the dev mocks of the GitHub projects API
// (`/auth/api/v1/github/projects*`) so the `/admin/github-projects` pages, and
// the full create / read / update / delete cycle behind them, work in
// `pnpm dev` without a Gafaelfawr that has token exchange enabled.
//
// Seeds from the shared `mockGitHubProjects` fixtures in
// `@lsst-sqre/gafaelfawr-client`, so the dev server, the package's tests and
// any Storybook stories show the same projects, plus a few more projects
// provisioned from the `technote` template so its listing has more than two
// rows. The rules each write must pass (lifetimes, scopes, bot usernames,
// pinned ids, constraint overlap) are in `githubProjectRules.ts`. Colocated
// with the rest of the dev tooling so it never reaches the production build.

import { isDeepStrictEqual } from 'node:util';
import {
  type GitHubProject,
  mockGitHubProjects,
  mockGitHubProjectTemplates,
} from '@lsst-sqre/gafaelfawr-client';

import {
  DevGitHubApiError,
  type DevGitHubProjectCreate,
  type DevGitHubProjectUpdate,
  deriveGitHubBotUsername,
  type GitHubProjectConstraints,
  githubProjectsOverlap,
  lookupDevGitHubRepository,
  normalizeScopes,
  resolveMaxLifetime,
  validateGitHubProjectScopes,
} from './githubProjectRules';

/** Exact-match filters of `GET /github/projects`. */
export type DevGitHubProjectFilters = {
  /** Compared case-insensitively */
  repository?: string | null;
  username?: string | null;
  template?: string | null;
  requestedBy?: string | null;
};

/** A project provisioned from the `technote` template, for the seed. */
function technoteProject(
  id: number,
  repository: string,
  requestedBy: string,
  created: string
): GitHubProject {
  const technote = mockGitHubProjectTemplates.find(
    (template) => template.name === 'technote'
  );
  const { id: repositoryId, owner_id } = lookupDevGitHubRepository(repository);
  const name = repository.split('/')[1].toUpperCase();
  return {
    id,
    template: 'technote',
    description: `Documentation builds for ${name}`,
    requested_by: requestedBy,
    username: deriveGitHubBotUsername(repository),
    repository,
    repository_id: repositoryId,
    repository_owner_id: owner_id,
    workflow: technote?.workflow ?? null,
    environment: null,
    ref: null,
    scopes: technote?.scopes ?? [],
    max_lifetime: technote?.max_lifetime ?? 'PT1H',
    uid: null,
    gid: null,
    groups: null,
    enabled: true,
    created,
    created_by: 'bot-templatebot',
    modified: created,
    modified_by: 'bot-templatebot',
  };
}

/** The seeded projects, with scopes sorted as Gafaelfawr returns them. */
function seedProjects(): GitHubProject[] {
  const seeds = [
    ...structuredClone(mockGitHubProjects),
    technoteProject(
      6,
      'lsst-dm/dmtn-310',
      'slack:U05HN2P7Q',
      '2026-11-24T18:05:00Z'
    ),
    technoteProject(
      7,
      'lsst-sqre/sqr-089',
      'slack:U02K3M9RA',
      '2026-11-28T11:40:00Z'
    ),
  ];
  return seeds.map((project) => ({
    ...project,
    scopes: normalizeScopes(project.scopes),
  }));
}

let projects: GitHubProject[] = seedProjects();

/** Ids come from a sequence, as in Gafaelfawr's database: never reused. */
function initialNextId(): number {
  return Math.max(0, ...projects.map((project) => project.id)) + 1;
}

let nextId = initialNextId();

/** The current time as Gafaelfawr stores it: UTC, whole seconds. */
function now(): string {
  return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
}

/** Return the projects matching every given filter, ordered by id. */
export function getDevGitHubProjects(
  filters: DevGitHubProjectFilters = {}
): GitHubProject[] {
  const { repository, username, template, requestedBy } = filters;
  return projects
    .filter(
      (project) =>
        (!repository ||
          project.repository.toLowerCase() === repository.toLowerCase()) &&
        (!username || project.username === username) &&
        (!template || project.template === template) &&
        (!requestedBy || project.requested_by === requestedBy)
    )
    .sort((a, b) => a.id - b.id);
}

/** Return the project with the given id, or undefined if there is none. */
export function getDevGitHubProjectById(
  projectId: number
): GitHubProject | undefined {
  return projects.find((project) => project.id === projectId);
}

/**
 * Resolve a project's bot username, as Gafaelfawr's `_resolve_username`.
 *
 * An explicit username is used as is. A derived one is refused if a project
 * for a different repository already has it, since the derivation is
 * ambiguous once hyphens are involved.
 *
 * @param excludeId - The project's own id, when it is being changed
 * @throws DevGitHubApiError 409 `duplicate_username`, or 422
 *   `invalid_username` for a derived name that is not valid
 */
function resolveUsername(
  username: string | null | undefined,
  repository: string,
  excludeId?: number
): string {
  if (username) {
    return username;
  }
  const derived = deriveGitHubBotUsername(repository);
  const clash = projects.find(
    (other) =>
      other.id !== excludeId &&
      other.username === derived &&
      other.repository.toLowerCase() !== repository.toLowerCase()
  );
  if (clash) {
    throw new DevGitHubApiError(
      409,
      'duplicate_username',
      `Username ${derived} derived from ${repository} is already used by GitHub project ${clash.id} for ${clash.repository}, provide an explicit username`,
      ['body', 'username']
    );
  }
  return derived;
}

/**
 * Refuse an enabled project whose constraints overlap another enabled project
 * for the same repository, as Gafaelfawr's `_check_overlap`. Disabled projects
 * never match a token, so they take no part on either side.
 *
 * @throws DevGitHubApiError 409 `github_project_overlap`
 */
function checkOverlap(
  candidate: GitHubProjectConstraints & { enabled: boolean },
  excludeId?: number
): void {
  if (!candidate.enabled) {
    return;
  }
  const other = projects.find(
    (existing) =>
      existing.id !== excludeId &&
      existing.enabled &&
      githubProjectsOverlap(existing, candidate)
  );
  if (other) {
    throw new DevGitHubApiError(
      409,
      'github_project_overlap',
      `Constraints overlap GitHub project ${other.id} for ${other.repository}`,
      ['body', 'repository']
    );
  }
}

/**
 * Register a project, as Gafaelfawr's `create_project`.
 *
 * Checks run in Gafaelfawr's order: scopes, lifetime (defaulting to one
 * hour), the repository lookup that pins its ids, the bot username, then
 * overlap. Nothing is stored unless every check passes.
 *
 * @param create - The validated create body (`max_lifetime` in seconds)
 * @param actor - Username recorded as `created_by` and `modified_by` (the dev
 *   persona, standing in for the authenticated admin)
 * @param options - `template` names the template a project is provisioned
 *   from; projects registered directly have none
 * @returns The stored project
 * @throws DevGitHubApiError for any rule the project breaks
 */
export function addDevGitHubProject(
  create: DevGitHubProjectCreate,
  actor: string,
  options: { template?: string | null } = {}
): GitHubProject {
  validateGitHubProjectScopes(create.scopes);
  const max_lifetime = resolveMaxLifetime(create.max_lifetime);
  const repository = lookupDevGitHubRepository(create.repository);
  const username = resolveUsername(create.username, repository.full_name);

  const timestamp = now();
  const project: GitHubProject = {
    id: nextId,
    template: options.template ?? null,
    description: create.description ?? null,
    requested_by: create.requested_by ?? null,
    username,
    repository: repository.full_name,
    repository_id: repository.id,
    repository_owner_id: repository.owner_id,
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
  checkOverlap(project);

  nextId += 1;
  projects.push(project);
  return project;
}

/**
 * Change a project, as Gafaelfawr's `update_project`.
 *
 * Only the fields present change, and an optional field set to `null` is
 * cleared. A new repository has its ids pinned again but keeps the username
 * unless `username` is also given; `username: null` derives it again from the
 * (possibly new) repository. The result must not overlap another enabled
 * project, so enabling a project into an overlap is refused. An update that
 * changes nothing returns the project with its modification time and actor
 * untouched.
 *
 * @param update - The validated update body (`max_lifetime` in seconds)
 * @param actor - Username recorded as `modified_by`
 * @returns The project as it now is, or undefined if no project has that id
 * @throws DevGitHubApiError for any rule the change breaks; scopes and the
 *   lifetime are checked before the project is looked up, as in Gafaelfawr
 */
export function updateDevGitHubProject(
  projectId: number,
  update: DevGitHubProjectUpdate,
  actor: string
): GitHubProject | undefined {
  if (update.scopes) {
    validateGitHubProjectScopes(update.scopes);
  }
  const max_lifetime =
    update.max_lifetime === undefined
      ? undefined
      : resolveMaxLifetime(update.max_lifetime);

  const index = projects.findIndex((project) => project.id === projectId);
  if (index === -1) {
    return undefined;
  }
  const old = projects[index];

  const changes: Partial<GitHubProject> = {};
  for (const [field, value] of Object.entries(update)) {
    if (value !== undefined) {
      Object.assign(changes, { [field]: value });
    }
  }
  if (update.scopes) {
    changes.scopes = normalizeScopes(update.scopes);
  }
  if (max_lifetime !== undefined) {
    changes.max_lifetime = max_lifetime;
  }
  if (update.repository && update.repository !== old.repository) {
    const repository = lookupDevGitHubRepository(update.repository);
    changes.repository = repository.full_name;
    changes.repository_id = repository.id;
    changes.repository_owner_id = repository.owner_id;
  } else {
    delete changes.repository;
  }
  if ('username' in update && update.username === null) {
    changes.username = resolveUsername(
      null,
      changes.repository ?? old.repository,
      projectId
    );
  }

  const candidate: GitHubProject = { ...old, ...changes };
  if (isDeepStrictEqual(candidate, old)) {
    return old;
  }
  checkOverlap(candidate, projectId);

  const updated: GitHubProject = {
    ...candidate,
    modified: now(),
    modified_by: actor,
  };
  projects[index] = updated;
  return updated;
}

/** Delete a project by id. Returns true if a project was removed. */
export function deleteDevGitHubProject(projectId: number): boolean {
  const index = projects.findIndex((project) => project.id === projectId);
  if (index === -1) {
    return false;
  }
  projects.splice(index, 1);
  return true;
}

/** Reset the store to its seeded state. Primarily for tests. */
export function resetDevGitHubProjects(): void {
  projects = seedProjects();
  nextId = initialNextId();
}
