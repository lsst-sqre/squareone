---
'squareone': minor
---

Register a GitHub project for GitHub Actions token exchange on a new `/admin/github-projects/new` page

- The `/admin/github-projects` listing has a "Register a GitHub project" button, except where token exchange is not enabled or Gafaelfawr refuses the admin.
- The form asks for the repository (`owner/name`, the only required field), a description, who the project was requested by (starting as `gafaelfawr:<your username>`, and editable or clearable), the bot username (left blank, Gafaelfawr derives `bot-gh-<owner>-<repo>`, which the help text names), the workflow, environment and Git ref constraints (blank ones match anything), the scopes (the environment's configured scopes, less the `admin:` and `user:` scopes Gafaelfawr refuses, possibly none), the maximum token lifetime, and an optional UID, GID and groups for the minted tokens.
- The maximum lifetime is chosen from 15 minutes, 30 minutes, 1 hour (the default), 2 hours and 6 hours, or "Custom", which takes a number of minutes or hours. It is sent to Gafaelfawr in seconds. The control is the reusable `MaxLifetimeField` component.
- A malformed repository, bot username, workflow, ref, custom lifetime or identity value is caught before anything is sent.
- On success the page goes to the new project's page, `/admin/github-projects/<id>`. A failure keeps the form's values: Gafaelfawr's 409 and 422 messages are shown on the field they concern (a constraint overlap on the repository, a lifetime over the environment's cap on the lifetime), and when Gafaelfawr cannot reach GitHub the form says that nothing was changed and offers to try again.
- The development server's login info now lists the `exec:linkcheck` and `write:docverse` scopes, which the seeded GitHub projects carry.
