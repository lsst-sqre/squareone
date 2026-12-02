/**
 * The GitHub Actions job fragment that obtains a Gafaelfawr token for a
 * GitHub project, as the project detail page offers it for copying.
 */

import type { GitHubProject } from '@lsst-sqre/gafaelfawr-client';

/** The action that exchanges a job's GitHub ID token for a Gafaelfawr token. */
export const GAFAELFAWR_TOKEN_ACTION = 'lsst-sqre/gafaelfawr-token-action@v1';

/**
 * The `id` of the snippet's token step, so later steps of the job read the
 * token as `steps.<id>.outputs.token`.
 */
export const GAFAELFAWR_TOKEN_STEP_ID = 'gafaelfawr';

/**
 * Build a GitHub Actions job fragment that obtains a Gafaelfawr token for a
 * project, using `lsst-sqre/gafaelfawr-token-action`.
 *
 * The fragment holds the keys that go into a job: `permissions` (the
 * `id-token: write` the action needs, and the `contents: read` that a job
 * setting `permissions` must keep to check out its repository) and `steps`
 * with the token step. That step requests every scope of the project through
 * the action's `scopes` input; a project without scopes gets no `scopes`
 * input, since the token then carries none anyway. The scopes go on the
 * input's one line, separated by spaces (the action also accepts commas or
 * newlines): a one-line plain value keeps scope names such as
 * `exec:linkcheck` from reading as YAML keys, to people and to the page's
 * syntax highlighting alike.
 *
 * @param project - The project, of which only the scopes are used.
 * @param baseUrl - This site's base URL, which the action takes as `base-url`
 *   to find the environment's Gafaelfawr and whose origin is, by default, the
 *   ID token's audience. Trailing slashes are dropped, as Gafaelfawr's guide
 *   writes the base URL without one.
 * @returns The fragment as YAML, ending in a newline.
 */
export function buildWorkflowSnippet(
  project: Pick<GitHubProject, 'scopes'>,
  baseUrl: string
): string {
  const lines = [
    'permissions:',
    '  contents: read',
    '  id-token: write # lets the action authenticate to Gafaelfawr',
    'steps:',
    '  - name: Get a Gafaelfawr token',
    `    id: ${GAFAELFAWR_TOKEN_STEP_ID}`,
    `    uses: ${GAFAELFAWR_TOKEN_ACTION}`,
    '    with:',
    `      base-url: ${baseUrl.replace(/\/+$/, '')}`,
  ];
  if (project.scopes.length > 0) {
    lines.push(`      scopes: ${project.scopes.join(' ')}`);
  }
  return `${lines.join('\n')}\n`;
}
