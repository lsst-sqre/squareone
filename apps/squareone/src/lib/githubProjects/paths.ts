/**
 * The URLs of the GitHub projects admin pages.
 */

/** The listing of every GitHub project. */
export const GITHUB_PROJECTS_PATH = '/admin/github-projects';

/** The listing of every GitHub project template. */
export const GITHUB_PROJECT_TEMPLATES_PATH = `${GITHUB_PROJECTS_PATH}/templates`;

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
