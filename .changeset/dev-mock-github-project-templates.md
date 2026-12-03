---
'squareone': patch
---

Mock Gafaelfawr's GitHub project templates and provisioning API in the development server

`pnpm dev` now answers Gafaelfawr's GitHub project template routes, `/auth/api/v1/github/project-templates` (`GET` to list, `POST` to create), `/auth/api/v1/github/project-templates/{name}` (`GET`, `PATCH` and `DELETE`) and `/auth/api/v1/github/project-templates/{name}/projects` (`POST` to provision a project), from dev-only route handlers under `/api/dev/gafaelfawr/v1/github/project-templates`, rewritten from the real paths. They are backed by an in-memory store seeded with the client package's `mockGitHubProjectTemplates`: the enabled `technote` template the seeded technote projects were provisioned from, an enabled `times-square` template, and a disabled `legacy-docs` template, neither with projects.

The mock behaves like Gafaelfawr's handlers:

- It answers 401 when the dev session is logged out and 403 without the `admin:token` scope. The provisioning route also accepts `admin:github-oidc-provision`, which the `/dev` panel now offers, so a provisioner persona can provision projects but gets 403 from every other template and project route.
- The listing is ordered by name. An unknown name answers 404 `not_found`, and a name that is not a lowercase slug of at most 64 characters answers 422.
- Creating a template takes owners as bare names and returns them as `{ name, id }` with fake but stable ids, the same ids the projects mock pins as the `repository_owner_id` of their repositories. The owner `no-such-owner` answers 422 `unknown_owner`, a name already in use answers 409 `duplicate_template`, and the scope and lifetime rules are those of the projects mock. Duplicate owners and a repository pattern that is not a regular expression answer 422.
- `PATCH` changes only the fields present, `null` clears an optional field, and a `name` is ignored. A new owner list keeps the pinned ids of owners already on the template. Projects already provisioned from the template are not changed.
- `DELETE` answers 204, or 409 `template_in_use` naming how many projects were provisioned from the template.
- Provisioning answers 409 `template_disabled` for a disabled template, and 422 `repository_not_allowed` when the repository's owner is not one of the template's owners or its name does not fully match the template's repository pattern (case-insensitively). Otherwise it creates a project from the template's workflow, environment, ref, scopes, lifetime and identity fields that records the template, with the projects mock's username and overlap checks, and answers 201. A repeat for a repository already provisioned from the same template answers 200 with the existing project.
