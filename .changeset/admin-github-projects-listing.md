---
'squareone': minor
---

List the GitHub projects of Gafaelfawr's GitHub Actions token exchange on a new `/admin/github-projects` page

- A new admin page id, `githubProjects`, gates the GitHub projects pages. Its default scope is `admin:token`, the scope every one of Gafaelfawr's `/auth/api/v1/github/*` admin routes requires, so `adminPageScopes` needs no change for environments that use Gafaelfawr's standard scopes. Set `githubProjects: []` to hide the pages in an environment without GitHub Actions token exchange.
- The admin sidebar lists "GitHub projects" after "OIDC clients" for users who hold the configured `githubProjects` scopes.
- `/admin/github-projects` lists every registered project, sorted by repository and sortable by any column: the repository (with a "Disabled" badge for a disabled project), the workflow it is constrained to (without the `.github/workflows/` directory, or "Any workflow"), and when it was created. Beneath each project are the scopes its tokens may carry ("No scopes" when there are none), its GitHub environment and Git ref constraints when set, the template it was provisioned from, and its description.
- A filter box narrows the list to the projects whose `owner/name` contains the typed text, ignoring case, and says how many of the projects it shows. The filter is kept in the URL as `?q=`, replacing the URL rather than adding a history entry, so a filtered view can be shared and opening its URL reproduces it.
- When Gafaelfawr answers 404 (token exchange is not enabled in the environment), the page says so without offering a retry; a 403 names the `admin:token` scope; any other failure shows its message with a "Retry" button.
