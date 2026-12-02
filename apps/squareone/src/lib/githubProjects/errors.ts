/**
 * Shared failure copy for the GitHub projects admin pages.
 */
import { toGafaelfawrErrorInfo } from '@lsst-sqre/gafaelfawr-client';

/**
 * The scope Gafaelfawr itself requires on every `/github/*` admin route.
 *
 * Distinct from the `adminPageScopes` mapping that decides who is *offered*
 * these pages: that one is deployment-configurable, while this one is fixed by
 * the API, so a 403 coming back from Gafaelfawr can name it outright.
 */
export const GITHUB_PROJECTS_API_SCOPE = 'admin:token';

/**
 * What a 404 means on the per-project routes: this project is gone, not that
 * the environment lacks token exchange (the collection route's meaning of the
 * same status).
 */
export const GITHUB_PROJECT_GONE_MESSAGE =
  'This GitHub project no longer exists. It may have been deleted by another administrator.';

/**
 * Turn a failed disable, enable or delete of a GitHub project into the
 * sentence to show where the admin acted: in the confirmation, or in the
 * project's row.
 *
 * Gafaelfawr's own message already says what went wrong for most failures,
 * above all the 409 for enabling a project whose constraints overlap another
 * enabled project's, which names that project, so it passes through verbatim.
 * The exceptions are the statuses whose message is not actionable on its
 * own: a 403, which is really "you are missing the scope the API requires",
 * and a 404, which on these routes means the project was deleted in the
 * meantime.
 *
 * @param error - Anything thrown by a client function or mutation hook
 * @returns A sentence to render inline
 */
export function describeGitHubProjectActionFailure(error: unknown): string {
  const { status, message } = toGafaelfawrErrorInfo(error);

  if (status === 403) {
    return `Gafaelfawr refused this request: your account does not hold the ${GITHUB_PROJECTS_API_SCOPE} scope that the GitHub projects API requires. Contact your administrator to request it.`;
  }

  if (status === 404) {
    return GITHUB_PROJECT_GONE_MESSAGE;
  }

  return message;
}
