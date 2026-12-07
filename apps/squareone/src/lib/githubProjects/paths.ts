/**
 * The URLs of the GitHub projects admin pages.
 */
import { GITHUB_PROJECT_TEMPLATE_NAME_PATTERN } from '@lsst-sqre/gafaelfawr-client';

/** The listing of every GitHub project. */
export const GITHUB_PROJECTS_PATH = '/admin/github-projects';

/** The page that registers a GitHub project, directly or from a template. */
export const NEW_GITHUB_PROJECT_PATH = `${GITHUB_PROJECTS_PATH}/new`;

/**
 * The registration page, with the named template preselected through its
 * `template` query parameter when one is given.
 */
export function newGitHubProjectPath(templateName?: string): string {
  if (!templateName) {
    return NEW_GITHUB_PROJECT_PATH;
  }
  const query = new URLSearchParams({ template: templateName });
  return `${NEW_GITHUB_PROJECT_PATH}?${query}`;
}

/** The listing of every GitHub project template. */
export const GITHUB_PROJECT_TEMPLATES_PATH = `${GITHUB_PROJECTS_PATH}/templates`;

/** The page that creates a GitHub project template. */
export const NEW_GITHUB_PROJECT_TEMPLATE_PATH = `${GITHUB_PROJECT_TEMPLATES_PATH}/new`;

/**
 * The detail page of the template with this name, encoded as one path
 * segment as the client encodes it for Gafaelfawr's routes.
 */
export function githubProjectTemplatePath(name: string): string {
  return `${GITHUB_PROJECT_TEMPLATES_PATH}/${encodeURIComponent(name)}`;
}

/**
 * The listing of the projects provisioned from the template with this name,
 * beneath the template's detail page.
 */
export function githubProjectTemplateProjectsPath(name: string): string {
  return `${githubProjectTemplatePath(name)}/projects`;
}

/** The detail page of the project with this id. */
export function githubProjectPath(projectId: number): string {
  return `${GITHUB_PROJECTS_PATH}/${projectId}`;
}

/**
 * The query parameter that marks a project detail page as reached by
 * provisioning a repository that had already been provisioned from the same
 * template, so the page can say that the project already existed.
 */
export const ALREADY_PROVISIONED_PARAM = 'provisioned';

/** The value of {@link ALREADY_PROVISIONED_PARAM} that marks it. */
const ALREADY_PROVISIONED_VALUE = 'existing';

/**
 * The detail page of a project that provisioning returned unchanged, because
 * the repository had already been provisioned from the same template: the
 * page then says so ({@link isAlreadyProvisionedParam}).
 */
export function alreadyProvisionedGitHubProjectPath(projectId: number): string {
  const query = new URLSearchParams({
    [ALREADY_PROVISIONED_PARAM]: ALREADY_PROVISIONED_VALUE,
  });
  return `${githubProjectPath(projectId)}?${query}`;
}

/**
 * Whether a detail page's {@link ALREADY_PROVISIONED_PARAM} search parameter,
 * as a Next.js page receives it, marks the project as already provisioned.
 */
export function isAlreadyProvisionedParam(
  value: string | string[] | undefined
): boolean {
  const values = Array.isArray(value) ? value : [value];
  return values.includes(ALREADY_PROVISIONED_VALUE);
}

/**
 * The project id a detail page's `[id]` route segment names, or null when it
 * is not a positive integer, which no project can have, so the page shows it
 * as not found without asking Gafaelfawr.
 */
export function parseGitHubProjectId(segment: string): number | null {
  if (!/^\d+$/.test(segment)) {
    return null;
  }
  const projectId = Number(segment);
  return Number.isSafeInteger(projectId) && projectId >= 1 ? projectId : null;
}

/**
 * Whether a template detail page's `[name]` route segment can name a
 * template: a lowercase slug of at most 64 characters, as Gafaelfawr requires
 * of every template name. Any other segment names none, so the page shows it
 * as not found without asking Gafaelfawr.
 */
export function isGitHubProjectTemplateName(segment: string): boolean {
  return (
    segment.length <= 64 && GITHUB_PROJECT_TEMPLATE_NAME_PATTERN.test(segment)
  );
}
