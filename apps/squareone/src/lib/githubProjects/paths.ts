/**
 * The URLs of the GitHub projects admin pages.
 */
import { GITHUB_PROJECT_TEMPLATE_NAME_PATTERN } from '@lsst-sqre/gafaelfawr-client';

/** The listing of every GitHub project. */
export const GITHUB_PROJECTS_PATH = '/admin/github-projects';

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

/** The detail page of the project with this id. */
export function githubProjectPath(projectId: number): string {
  return `${GITHUB_PROJECTS_PATH}/${projectId}`;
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
