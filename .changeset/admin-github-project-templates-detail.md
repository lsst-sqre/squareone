---
'squareone': minor
---

View, edit, disable, enable and delete a GitHub project template on a new `/admin/github-projects/templates/<name>` page

- The page shows what Gafaelfawr recorded about the template: its name, whether it is enabled, its GitHub owners (each linked to GitHub, with the id Gafaelfawr pinned when it was added), how many projects were provisioned from it, and who created and last modified it, and when.
- Beneath is the template form, filled in with the template's values, with the name shown but not editable, and saved with "Save changes". Saving sends Gafaelfawr a `PATCH` of only the fields that changed, with a cleared field (such as the repository pattern) sent as `null` to clear it; saving with nothing changed sends nothing. The page says that changes apply only to projects provisioned from the template afterwards. Gafaelfawr's refusals, such as an owner GitHub doesn't know, are shown on the field they concern with the input kept, and after a save the form shows the template as Gafaelfawr stored it.
- **Disable template** and **Enable template** apply at once, without a confirmation, since disabling only stops new projects from being provisioned from the template. **Delete template** asks for confirmation; Gafaelfawr's refusal to delete a template that projects were provisioned from is shown in the dialog with the advice to disable the template instead. Deleting returns to the templates listing, which no longer shows the template.
- A name that no template has shows a "Template not found" note with a link back to the listing; a 403 names the `admin:token` scope; any other failure to load offers "Retry".
- In the `/admin/github-projects/templates` listing, each template's name now links to its page, and each row gains an actions menu with "Edit" (the template's page), "Disable" or "Enable", which apply at once, and "Delete", which asks for confirmation. A failed disable or enable is shown in the template's row, and a refused delete in the confirmation. A newly created template now lands on its page.
