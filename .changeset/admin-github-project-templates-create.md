---
'squareone': minor
---

Create a GitHub project template for GitHub Actions token exchange on a new `/admin/github-projects/templates/new` page

- The `/admin/github-projects/templates` listing has a "New template" button, except where token exchange is not enabled or Gafaelfawr refuses the admin.
- The form asks for the template's name (a lowercase slug such as `technote`, required, which can't be changed later; `new` is refused because it is the create page's own address), a description, the owners (the GitHub organizations or users whose repositories may be provisioned from it, one per line, at least one), an optional repository-name pattern (a regular expression Gafaelfawr checks), and the workflow, environment and Git ref constraints, scopes, maximum token lifetime and identity fields that every project provisioned from it gets, with the same controls and rules as the project form.
- A malformed name, a missing or malformed owner, an owner listed twice, and a malformed workflow, ref, custom lifetime or identity value are caught before anything is sent.
- Links can fill in the form with query parameters named after Gafaelfawr's API fields: `name`, `description`, `owners` (comma-separated), `repository_pattern`, `workflow`, `environment`, `ref`, `scopes`, `max_lifetime`, `uid`, `gid` and `groups`, parsed as on the project form. For example, `/admin/github-projects/templates/new?name=technote&owners=lsst-sqre,lsst-dm&scopes=write:docverse`.
- On success the page goes to the new template's page, `/admin/github-projects/templates/<name>`. A failure keeps the form's values: a 409 for a name already in use is shown on the name, a 422 for an owner GitHub doesn't know on the owners, a 422 for an invalid pattern on the pattern, and a lifetime over the environment's cap on the lifetime; when Gafaelfawr can't reach GitHub to look up the owners, the form says that nothing was changed and offers to try again.
- The project and template forms now share their constraint, scope, lifetime and identity fields, so the two stay alike.
