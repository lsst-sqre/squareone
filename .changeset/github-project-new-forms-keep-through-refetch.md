---
'squareone': patch
---

Keep the forms on `/admin/github-projects/new` and `/admin/github-projects/templates/new` mounted through a refetch, with what was typed in them

- On a link that names a template (`?template=<name>`), when the first load of the templates had failed, "Reload templates" or returning to the browser tab swapped the form for "Loading the <name> template…", and the form came back empty. Now the form stays while the templates reload. If the template loads and is enabled, the form takes it up as if it had been picked from the select, keeping the repository, description and requested-by; if no enabled template has the name, a note says so and the form stays as it is; if the reload fails again, the note that templates could not be loaded returns over the same form. A first visit to such a link still waits for the template before showing a form.
- The two pages no longer swap their form for "Failed to load authentication information" when a refresh of the sign-in information comes back empty after it had loaded (it is refreshed on returning to the tab once 30 seconds old, and a transient Gafaelfawr failure reads as empty). They keep the sign-in information last loaded, under a warning that it could not be refreshed, with a Retry; a submit made meanwhile is refused with "CSRF token not available. Please log in again." on the form, keeping the input. The admin section's own scope check reads the same refresh, though, and for now still shows "Unauthorized" in the page's place when it comes back empty.
