---
'squareone': patch
---

Mock Gafaelfawr's GitHub projects API in the development server

`pnpm dev` now answers Gafaelfawr's GitHub Actions token exchange project routes, `/auth/api/v1/github/projects` (`GET` to list, `POST` to register) and `/auth/api/v1/github/projects/{id}` (`GET`, `PATCH` and `DELETE`), from dev-only route handlers under `/api/dev/gafaelfawr/v1/github/projects`, rewritten from the real paths. They are backed by an in-memory store seeded with the client package's `mockGitHubProjects` plus two more projects provisioned from the `technote` template, so the store holds four `technote` projects, hand-registered projects, a disabled project and one with an `environment` constraint.

The mock behaves like Gafaelfawr's handlers:

- It answers 401 when the dev session is logged out and 403 without the `admin:token` scope. Errors use Gafaelfawr's `ErrorModel` body, with its error types and locations.
- The listing is ordered by id and supports the exact-match filters `repository` (compared case-insensitively), `username`, `template` and `requested_by`. An unknown id answers 404 `not_found`.
- Registering a project derives the bot username as `bot-gh-<owner>-<repo>` (lowercased, with each run of other characters turned into one hyphen) when none is given, and pins fake but stable repository and owner ids. `max_lifetime` is accepted as a number of seconds or an ISO 8601 duration and returned as ISO 8601. It defaults to one hour, and a value under five minutes or over six hours answers 422 `invalid_max_lifetime`.
- `admin:` and `user:` scopes answer 422 `invalid_scopes`, and the repository `lsst-sqre/does-not-exist` answers 422 `unknown_repository`. A derived username that a project for another repository already has answers 409 `duplicate_username`. An enabled project whose workflow, environment and ref constraints overlap an enabled project for the same repository answers 409 `github_project_overlap`.
- `PATCH` changes only the fields present. `null` clears an optional field, `username: null` derives the username again, and a change that would overlap another enabled project, including enabling a disabled one, answers 409. `DELETE` answers 204.
- `created_by` and `modified_by` record the dev persona's username.
