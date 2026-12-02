---
'squareone': minor
---

List the GitHub project templates of Gafaelfawr's GitHub Actions token exchange on a new `/admin/github-projects/templates` page

- The admin sidebar shows "Templates" indented beneath "GitHub projects" while the current page is one of the `/admin/github-projects` pages, and highlights it on the templates page. It shares the `githubProjects` page scopes with its parent, so a user without them sees neither item, and the page itself is gated on the same scopes.
- `/admin/github-projects/templates` lists every template, sorted by name and sortable by any column: the name (with a "Disabled" badge for a template that may no longer be provisioned from), the GitHub owners whose repositories may use it, the workflow it constrains projects to (without the `.github/workflows/` directory, or "Any workflow"), the number of projects provisioned from it, and when it was created. Beneath each template are its description, the repository-name pattern ("Any repository name" when it has none) and the scopes its projects get ("No scopes" when there are none).
- The project counts come from one request for every project, grouped by the template each was provisioned from. Until that request answers, or if it fails, the templates are still listed with the counts blank.
- When Gafaelfawr answers 404 (token exchange is not enabled in the environment), the page says so without offering a retry; a 403 names the `admin:token` scope; any other failure shows its message with a "Retry" button.
