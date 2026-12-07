/**
 * How many GitHub projects each template has provisioned.
 *
 * Gafaelfawr reports no count on a template, but every project records the
 * template it was provisioned from, so the templates listing loads the whole
 * project list once (the API does not paginate) and counts it here, rather
 * than asking for each template's projects in turn.
 */

/**
 * The number of `projects` provisioned from each template, keyed by template
 * name. Projects registered directly (no `template`) are not counted, and a
 * template no project was provisioned from has no entry, for the caller to
 * read as zero.
 */
export function countProjectsByTemplate(
  projects: readonly { template?: string | null }[]
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const { template } of projects) {
    if (template) {
      counts.set(template, (counts.get(template) ?? 0) + 1);
    }
  }
  return counts;
}
