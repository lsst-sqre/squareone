---
'@lsst-sqre/gafaelfawr-client': patch
---

Refresh the vendored Gafaelfawr OpenAPI spec with the GitHub Actions token exchange routes

- Re-vendored `openapi.json` at Gafaelfawr 0.1.dev1+gb47a8edc1 (from 0.1.dev1+g15b55f810). The spec comes from roundtable-dev, which runs the Gafaelfawr branch that has these routes. data-dev does not serve the admin token listing yet.
- New admin routes for GitHub projects and project templates: `/auth/api/v1/github/projects`, `/auth/api/v1/github/projects/{project_id}`, `/auth/api/v1/github/project-templates`, `/auth/api/v1/github/project-templates/{name}`, and `/auth/api/v1/github/project-templates/{name}/projects`, with the `GitHubProject*`, `GitHubProjectTemplate*`, and `GitHubOwner` schemas. The spec also describes `POST /auth/api/v1/github/token`, the token exchange that workflows call.
- The spec now describes `GET /auth/api/v1/tokens`, the admin token listing that `fetchAdminTokens` already calls, with the `TokenSort` and `SortOrder` enums.
- In the spec, `TokenType` gained `github`, and `TokenInfo` and `TokenChangeHistoryEntry` gained an optional nullable `github_project_id`. This release changes only the vendored spec, not the client's Zod schemas or functions.
- The `fetch-openapi` script still defaults to `data-dev.lsst.cloud`, but a `GAFAELFAWR_HOST` environment variable can now override the host. For example, `GAFAELFAWR_HOST=roundtable-dev.lsst.cloud` fetches from roundtable-dev. The `check-openapi-drift` script reads the same variable, and the periodic CI workflow sets it to roundtable-dev until data-dev serves the same spec.
