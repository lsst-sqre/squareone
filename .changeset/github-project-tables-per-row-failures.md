---
'squareone': patch
---

Show each row's failed action in the GitHub project and template listings, and drop a row whose action finds it deleted

- On `/admin/github-projects` (and a template's projects page), when the enables of two projects are in flight and both fail, each row now shows its own failure. Before, the second failure replaced the first, and the first row showed no sign that its enable had failed. The **Disable** and **Enable** actions on `/admin/github-projects/templates` behave the same way. A row's failure still goes when it is dismissed, when the admin acts on that row again, when the project or template is enabled or disabled elsewhere, or when the row is gone, and none of these touches another row's failure. Each failure's **Dismiss** button now names the project or template it dismisses.
- When a row's action finds the project or template already deleted by another administrator (Gafaelfawr's 404), the listing now refetches at once and the row goes, rather than staying, with its actions still offered, until the browser tab regained focus. The admin can still read why the action failed: a project's failed enable, or a template's failed disable or enable, moves from the row to a note above the table, which stays until dismissed, and a failed disable or delete that asked for confirmation stays in its dialog until the dialog is closed.
- On a project's or a template's page, a save, disable, enable or delete that finds the project or template deleted now shows the page's "Project not found" or "Template not found" state at once, rather than leaving the page and its form in place until the next refetch.
