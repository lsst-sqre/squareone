/**
 * The repository filter of the GitHub projects listings.
 *
 * Gafaelfawr's `GET /github/projects` returns the whole list in one response
 * and offers only exact-match filters, so the listings narrow the loaded list
 * in the browser as the admin types.
 */

/**
 * The projects whose `owner/name` repository contains `query`, ignoring case
 * and whitespace around the query, in the order given. A blank query keeps
 * every project.
 *
 * Generic over anything with a `repository` so both the projects listing and
 * the per-template listing (and their tests) can share it.
 */
export function filterProjectsByRepository<T extends { repository: string }>(
  projects: T[],
  query: string
): T[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return projects;
  return projects.filter((project) =>
    project.repository.toLowerCase().includes(needle)
  );
}
