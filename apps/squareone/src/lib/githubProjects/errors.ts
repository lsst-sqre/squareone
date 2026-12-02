/**
 * Shared failure copy for the GitHub projects admin pages.
 */

/**
 * The scope Gafaelfawr itself requires on every `/github/*` admin route.
 *
 * Distinct from the `adminPageScopes` mapping that decides who is *offered*
 * these pages: that one is deployment-configurable, while this one is fixed by
 * the API, so a 403 coming back from Gafaelfawr can name it outright.
 */
export const GITHUB_PROJECTS_API_SCOPE = 'admin:token';
