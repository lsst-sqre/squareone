---
'squareone': patch
---

Handle unavailable sign-in information in the edit forms on `/admin/github-projects/[id]` and `/admin/github-projects/templates/[name]`

The edit form takes its scope options from the sign-in information, which lists the scopes this environment configures, and saves with its CSRF token. When that information was unavailable, the form offered only the project's or template's own scopes, each described as "Not a configured scope in this environment", and a save was refused with "CSRF token not available. Please log in again."

- When the first load of the sign-in information fails, the edit section shows a note that it could not be loaded, with a Retry, in place of the form. The form appears once a retry loads it.
- When a later refresh comes back empty (it is refreshed on returning to the tab once 30 seconds old, and a transient Gafaelfawr failure reads as empty), the form stays, with what was typed in it and the configured scopes last loaded, under a warning that the sign-in information could not be refreshed, with a Retry. Once it loads again the warning goes and Save works. The admin section's own scope check reads the same refresh, though, and for now still shows "Unauthorized" in the page's place when it comes back empty.
- With the sign-in information loaded, a scope the project or template has that the environment does not configure is still offered as "Not a configured scope in this environment".
- The details, workflow snippet, projects link, and the status and delete sections are unchanged in each of these states.
