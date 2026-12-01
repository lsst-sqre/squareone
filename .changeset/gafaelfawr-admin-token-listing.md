---
'@lsst-sqre/gafaelfawr-client': minor
---

List tokens across all users through Gafaelfawr's admin endpoint

The client now supports `GET /auth/api/v1/tokens`, the admin token listing added in lsst-sqre/gafaelfawr#1540. It requires the `admin:token` scope.

- `fetchAdminTokens(filters, baseUrl)` fetches one page and returns `{ tokens, nextCursor, totalCount }`. The filters map to the API's query parameters: `tokenType` → `token_type`, `username` → `username`, `usernamePrefix` → `username_prefix`, `scopes` → repeated `scope` (a token must hold all of them), and `sort` (`created` or `username`), `order` (`asc` or `desc`), `limit`, and `cursor` under their own names. If both `username` and `usernamePrefix` are set, only `username` is sent. A `limit` is always sent (50 by default), because Gafaelfawr only returns the `Link` and `X-Total-Count` pagination headers when a `limit` or `cursor` is given. `nextCursor` comes from the `Link` header's `rel="next"` entry and is `null` on the last page.
- A failed request throws a `GafaelfawrError` whose `statusCode` is the HTTP status and whose message is Gafaelfawr's error message when the body is an `ErrorModel`. Callers can tell a 403 (no `admin:token`), a 405 (a Gafaelfawr without the endpoint), and a 422 (conflicting filters or a stale cursor) apart.
- `adminTokensQueryOptions(filters, baseUrl, options)` is an infinite query over those pages. Like the OpenID Connect client queries, failures are logged, reported when report-worthy, and rethrown, and client errors are not retried.
- `useAdminTokens(filters, repertoireUrl, config)` returns `tokens`, `isLoading`, `isFetching`, `isLoadingMore`, `error`, `hasMore`, `totalCount`, `loadMore`, and `refetch`, the same shape as `useTokenChangeHistory`.
- New query keys: `gafaelfawrKeys.adminTokens()` (the root of every listing) and `gafaelfawrKeys.adminTokensList(baseUrl, filters)`, both nested under `gafaelfawrKeys.tokens()`.
- Deleting a token now refreshes the admin listings: `deleteTokenMutationConfig.getInvalidateKeys()` also returns `gafaelfawrKeys.adminTokens()`, so `useDeleteToken` invalidates every admin token listing, whatever its filters, along with the owner's token list. A token admin can delete another user's token by passing that user's name to `deleteToken(username, tokenKey)`.
- Creating a service token now refreshes the admin listings too: `createServiceTokenMutationConfig.getInvalidateKeys()` also returns `gafaelfawrKeys.adminTokens()`, so after a successful `useCreateServiceToken` creation every admin token listing refetches and the new token appears in it. A failed creation leaves the listings alone.
- New types: `AdminTokenFilters`, `AdminTokenListPage`, `TokenSort`, `SortOrder`, and `UseAdminTokensReturn`.
- New mock data: `mockServiceTokens`, service tokens for several bot users, including `bot-mobu` and `bot-mobu-tap`.
