/**
 * Display helpers for a GitHub project's workflow constraint.
 */

/** The directory every GitHub Actions workflow file lives in. */
const WORKFLOWS_DIRECTORY = '.github/workflows/';

/**
 * A workflow constraint as the listings show it, with the
 * `.github/workflows/` directory removed: `.github/workflows/ci.yaml` reads
 * `ci.yaml`, and a reusable workflow such as
 * `lsst-sqre/rubin-sphinx-technote-workflows/.github/workflows/ci.yaml` keeps
 * its owner and repository, reading
 * `lsst-sqre/rubin-sphinx-technote-workflows/ci.yaml`.
 *
 * Every workflow lives in that directory, so it says nothing that tells one
 * project from another, and dropping it keeps the column narrow.
 *
 * @returns The shortened workflow, or `null` when the project has no workflow
 *   constraint (any workflow matches), for the caller to word.
 */
export function shortenWorkflow(
  workflow: string | null | undefined
): string | null {
  if (!workflow) return null;
  return workflow.replace(WORKFLOWS_DIRECTORY, '');
}
