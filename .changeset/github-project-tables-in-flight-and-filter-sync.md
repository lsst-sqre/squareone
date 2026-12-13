---
'squareone': patch
---

Fix row actions, the empty state and the repository filter in the GitHub project and template tables

- With enables in flight for two projects at once, each row's "Enable" item now stays unavailable until that row's own request finishes. Before, starting a second row's enable made the first row's item available again, and the first request finishing made the second row's item available while its request was still running, so a second click could send a duplicate request. The "Disable" and "Enable" items on `/admin/github-projects/templates` behave the same way. One failure is still shown at a time: a later failure replaces an earlier one's message.
- A listing with no projects, such as a template's projects page for a template nothing was provisioned from, now gives its usual empty message when the URL has a `?q=` filter, instead of "No projects match" for a filter box that it does not show.
- The repository filter box now follows the URL after typing that repeats a value. For example, after typing `a`, clearing the box and typing `a` again, the sidebar's "GitHub projects" link left `a` in the box, still filtering the list, while the URL had no filter; now the box clears and every project is listed.
