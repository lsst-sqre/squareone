---
'@lsst-sqre/gafaelfawr-client': patch
---

Refresh the vendored Gafaelfawr OpenAPI spec with the admin token listing

- Re-vendored `openapi.json` at Gafaelfawr 0.1.dev1+ga450a1d41 (from 16.2.0). The spec comes from roundtable-dev, which runs the Gafaelfawr branch that has the admin token listing beside the GitHub Actions token exchange routes. data-dev does not serve the admin token listing yet.
- The spec now describes `GET /auth/api/v1/tokens`, the admin token listing that `fetchAdminTokens` already calls, with the `TokenSort` and `SortOrder` enums. The row `limit` of the paginated listings also gained a maximum of 2147483647.
- The GitHub project and project-template routes, the `github` token type and `github_project_id` were already in the 16.2.0 spec. This release changes only the vendored spec, not the client's Zod schemas or functions.
- The `fetch-openapi` script still defaults to `data-dev.lsst.cloud`, but a `GAFAELFAWR_HOST` environment variable can now override the host. For example, `GAFAELFAWR_HOST=roundtable-dev.lsst.cloud` fetches from roundtable-dev. The `check-openapi-drift` script reads the same variable, and the periodic CI workflow sets it to roundtable-dev until data-dev serves the same spec.
