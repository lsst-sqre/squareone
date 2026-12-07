---
'squareone': patch
---

Mock Gafaelfawr's admin token listing in the development server

`pnpm dev` now answers `GET /auth/api/v1/tokens`, the admin listing of every user's tokens added in lsst-sqre/gafaelfawr#1540, from a dev-only route handler (`/api/dev/gafaelfawr/v1/tokens`, rewritten from the real path). The dev token store that backs the per-user token mocks is now seeded with 53 service tokens for nine bot users, including `bot-mobu` and `bot-mobu-tap`, with a mix of scopes, creation dates spread over about a year and a half, and some expiration dates. Bot tokens are kept in the same per-user collections, so the per-user mocks can act on them: as in Gafaelfawr, a dev persona holding `admin:token` can now delete another user's token (`DELETE /auth/api/v1/users/{username}/tokens/{key}`), so deleting a bot's service token from `/admin/service-tokens` works locally and the token stays gone on reload. A persona without `admin:token` still gets a 403 for any username other than its own.

`pnpm dev` also answers `POST /auth/api/v1/tokens`, Gafaelfawr's admin token creation, on the same route, so creating a service token on `/admin/service-tokens/new` works locally and the new token shows up in the `/admin/service-tokens` list. Like Gafaelfawr, it answers 401 when the dev session is logged out, 403 without the `admin:token` scope, and 422 (pointing at the offending body field) for a body that is not JSON or fails `AdminTokenRequestSchema`. Otherwise it stores the new service token for the bot user (a bot user it has not seen before holds just that token), and answers 201 with the one-time token string and a `Location` header naming the new token.

The mock behaves like Gafaelfawr's handler:

- It answers 401 when the dev session is logged out and 403 without the `admin:token` scope.
- It supports the `token_type`, `username`, `username_prefix`, and repeated `scope` filters. A token must hold every listed scope. Giving both `username` and `username_prefix` answers 422 with error type `conflicting_filters`. Invalid parameter values answer 422 with FastAPI-style error details.
- It sorts by `sort` (`created`, the default, or `username`) and `order` (`desc`, the default, or `asc`). Ties are broken as in Gafaelfawr: by creation time and then token key, or by username (compared by code point), creation time, and token key.
- It pages with `limit` and `cursor`, using Gafaelfawr's cursor format. `Link` (`first`, plus `next` and `prev` when they exist) and `X-Total-Count` are sent only when a `limit` or `cursor` is given. A cursor used with a different sort field or order than the one that produced it answers 422 with error type `invalid_cursor`.
- Like Gafaelfawr, it leaves unset fields out of each token instead of sending them as `null`.
- The dev token store's `github` token, owned by `bot-gh-lsst-sqre-sqr-062`, is listed for `?token_type=github` and left out of a `?token_type=service` listing.
