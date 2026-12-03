---
'squareone': minor
---

View, edit, disable, enable and delete a GitHub project on a new `/admin/github-projects/<id>` page

- The page shows what Gafaelfawr recorded about the project: its id, the repository (linked to GitHub), the bot username, the repository and owner ids pinned when the repository was set, the template it was provisioned from or "Created directly", whether it is enabled, whom it was requested by, and who created and last modified it, and when.
- Beneath is the registration form, filled in with the project's values and saved with "Save changes". Saving sends Gafaelfawr a `PATCH` of only the fields that changed, with a cleared field sent as `null` to clear it; clearing the bot username has Gafaelfawr derive it again from the repository. Saving with nothing changed sends nothing. The form says that edits do not affect tokens already minted. Gafaelfawr's refusals are shown on the field they concern, with the input kept, as when registering, and after a save the form shows the project as Gafaelfawr stored it.
- A scope the project carries that the environment does not offer is still listed, checked, so it can be seen and removed.
- **Disable project** and **Delete project** ask for confirmation in the dialogs the listing uses, which say that the project's outstanding tokens are revoked. **Enable project** applies at once, and Gafaelfawr's refusal (such as a 409 for constraints that overlap another enabled project) is shown beside the button. Deleting returns to the listing, which no longer shows the project.
- An id that names no project shows a "Project not found" note with a link back to the listing; a 403 names the `admin:token` scope; any other failure to load offers "Retry".
- In the `/admin/github-projects` listing, each repository now links to its project's page, the row actions menu gains an "Edit" item that opens it, and a newly registered project lands on it.
