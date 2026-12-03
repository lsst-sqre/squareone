---
'squareone': patch
---

Keep a loaded GitHub project admin page on screen when a later fetch of it fails

- The GitHub projects and templates listings, a project's and a template's page, and a template's projects page refetch what they show when the browser tab regains focus. If that refetch failed (Gafaelfawr answering 502 while the admin was away from the tab, say), the page was replaced by its load failure, and an edit form open on a project or template page was lost with whatever had been typed in it. Now the page stays, with the form and its typed values, and a warning above it gives Gafaelfawr's message and a **Retry** button. The warning goes once a fetch succeeds.
- A refetch that answers 404 still shows "Project not found" or "Template not found" on a project's, a template's, or a template's projects page, and the listings still say that GitHub Actions token exchange is not enabled when Gafaelfawr answers 404. A first load that fails shows the same failure, 403 and "not enabled" states as before.
- While a first load waits for a network connection, these pages say they are loading, rather than showing an empty list or a failure.
