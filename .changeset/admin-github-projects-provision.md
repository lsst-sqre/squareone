---
'squareone': minor
---

Provision a GitHub project from a template on `/admin/github-projects/new`

- An optional "Template" select at the top of the registration form lists the enabled GitHub project templates. With one chosen, the form asks only for the repository, description and requested-by, shows what the template applies (its owners, repository pattern, workflow, environment, ref, scopes and maximum token lifetime) in place of the other fields, and submits with "Provision project". Gafaelfawr checks the repository against the template's owners and repository pattern; choosing "None" restores the full form, with what was entered in it.
- A provisioned project lands on its detail page. Provisioning a repository already provisioned from the same template (Gafaelfawr's `200`) also lands there, and the page says that the project already existed and nothing was changed.
- Failures are shown with the input kept: a repository the template doesn't allow, one GitHub doesn't know, or an overlap with another project on the repository field; a disabled template, a deleted template or a derived bot username already in use above the form; and, when Gafaelfawr can't reach GitHub, that nothing was changed, with "Try again".
- `?template=<name>` preselects a template. An unknown or disabled template is ignored, with a note, and the form registers directly. If the templates can't be loaded, a note says so and the page registers directly.
- The template detail page gains a "Provision a project" button that opens the registration form with the template chosen; it is unavailable while the template is disabled.
- The project detail page's Template field now links to the template's page.
