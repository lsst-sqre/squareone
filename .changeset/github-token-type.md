---
'squareone': minor
---

Show GitHub tokens and the GitHub project that authorized them

Gafaelfawr's `github` token type, minted by GitHub Actions token exchange for a GitHub project's bot user, is now handled wherever Squareone shows a token or its change history.

- A token's details show its type as "GitHub" and, under "GitHub project", a link to the project's page in the admin section (`/admin/github-projects/<id>`).
- In a change history, an expanded `github` token entry links to its GitHub project the same way, and a history that mixes token types names the entry a "GitHub token".
- `?token_type=github` is accepted as a token history filter. The list of valid token types now comes from the Gafaelfawr client's `TokenTypeSchema`, so a type Gafaelfawr adds needs no change here.
- The `/admin/service-tokens` list still shows service tokens only, so `github` tokens do not appear there.

In the development server:

- The dev token store holds a `github` token owned by `bot-gh-lsst-sqre-sqr-062`, the bot user of seeded GitHub project 1 (`lsst-sqre/sqr-062`), so the admin token listing returns it for `?token_type=github`.
- `pnpm dev` now answers Gafaelfawr's token change history, `/auth/api/v1/users/{username}/token-change-history`, from a dev-only route under `/api/dev/gafaelfawr/v1/users/{username}/token-change-history`. The history holds one `create` entry for each token the user has in the dev store, newest first, including the `github` token's entry with its project id. It supports the `token_type`, `key`, `since`, `until` and `ip_address` (an exact address) filters, answers 422 for an unknown token type, a key that is not 22 characters long or an invalid time, and returns the whole history without pagination. It answers 401 when logged out, and 403 for another user's history without `admin:token`. The token history pages and each token's "Change History" section now load in `pnpm dev` instead of failing.
