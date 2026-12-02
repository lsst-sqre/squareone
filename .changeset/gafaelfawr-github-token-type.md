---
'@lsst-sqre/gafaelfawr-client': minor
---

Support Gafaelfawr's `github` token type and the GitHub project id of a token

Gafaelfawr mints tokens of a new type, `github`, when a GitHub Actions workflow exchanges its OIDC ID token through a registered GitHub project. Until now a single such token made the whole token list, admin token listing or token change history that held it fail to parse.

- `TokenTypeSchema` (and so `TokenType`) now includes `github`. Code that handles every token type can derive the list from `TokenTypeSchema.options`.
- `TokenInfoSchema` and `TokenChangeHistoryEntrySchema` have an optional, nullable integer `github_project_id`: the id of the GitHub project that authorized the token, which Gafaelfawr sets only on `github` tokens. A response without it still parses, and `fetchTokenChangeHistory` normalizes an omitted `github_project_id` to `null`, as it does the entry's other optional fields.
- New mock data: `mockGitHubTokens`, a live `github` token for project 1 of `mockGitHubProjects` (`lsst-sqre/sqr-062`), owned by that project's bot user and carrying its scopes and id, and `mockGitHubTokenHistory`, the `create` entry Gafaelfawr records for it.
