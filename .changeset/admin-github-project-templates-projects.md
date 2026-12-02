---
'squareone': minor
---

List the GitHub projects provisioned from one template on a new `/admin/github-projects/templates/<name>/projects` page

- The page asks Gafaelfawr for only the template's projects (`?template=<name>`) and lists them in the same table as `/admin/github-projects`, with the same repository filter (kept in the URL as `?q=`) and the same "Edit", "Disable" or "Enable", and "Delete" row actions.
- The heading names the template and links to its page. A "Provision a project" button opens `/admin/github-projects/new?template=<name>`; it is unavailable while the template is disabled.
- A template without projects shows an empty list that says so, with the button. A template that doesn't exist shows a "Template not found" note with a link back to the templates listing rather than an empty list. A 403 names the `admin:token` scope, an environment without GitHub Actions token exchange says so, and any other failure offers "Retry".
- The Projects count in the `/admin/github-projects/templates` listing, and on each template's page, now links to this page.
- In the `/admin/github-projects` listing, the template a project was provisioned from now links to the template's page.
