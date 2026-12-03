# @lsst-sqre/gafaelfawr-client

## 3.5.0

### Minor Changes

- [#893](https://github.com/lsst-sqre/squareone/pull/893) [`6201b32`](https://github.com/lsst-sqre/squareone/commit/6201b3277fc07d775b9fd75f089584c1840c2af1) Thanks [@jonathansick](https://github.com/jonathansick)! - Keep the TAP `bytes_processed` quota when parsing user info

  The vendored `openapi.json` is re-vendored at Gafaelfawr 16.2.0 from data-dev (from 0.1.dev1+g15b55f810). `TapQuota` gained an optional nullable bytes-processed field (`bytes_processed` in responses), alongside `bytes_billed`. The spec also adds the GitHub project and project template endpoints (`/auth/api/v1/github/*`) with their schemas, a `github` token type, and a nullable `github_project_id` field on `TokenInfo` and `TokenChangeHistoryEntry`. The client does not yet model those GitHub additions.

  `TapQuotaSchema` now keeps `tap.<service>.bytes_processed`: the most data, in bytes, that the TAP service may process (scan) to produce the user's query results in a 24-hour window. It is optional and nullable, so a Gafaelfawr that does not send it, or sends `null`, still parses. `bytes_billed` is still parsed as before.

  `mockUserInfo`'s `qserv` TAP quota now carries a `bytes_processed` quota in place of its `bytes_billed` quota.

## 3.4.0

### Minor Changes

- [#808](https://github.com/lsst-sqre/squareone/pull/808) [`0bd39d8`](https://github.com/lsst-sqre/squareone/commit/0bd39d88a77ed0b9a65c59a274f217ad431d40cd) Thanks [@jonathansick](https://github.com/jonathansick)! - Cancel timed-out server-side requests for discovery, broadcasts and the ambient auth queries

  The fetch functions behind the queries that the Squareone layout prefetches accept an optional `AbortSignal` and pass it to `fetch`: the new `signal` option of `fetchServiceDiscovery` and `fetchBroadcasts`, and `signal` in the `AuthRequestInit` that `fetchUserInfo`, `fetchLoginInfo` and `fetchTokenInfo` take. `discoveryQueryOptions`, `broadcastsQueryOptions`, `userInfoQueryOptions`, `loginInfoQueryOptions` and `userScopesQueryOptions` (both sources) forward the signal from `reportingQueryFn`, so when a server-side query times out its request is aborted rather than left running. Browser requests are unchanged.

  An aborted discovery or broadcasts request never writes the in-process cache, even if its response arrives after the abort, so a timed-out request can't fill the cache for later requests.

- [#808](https://github.com/lsst-sqre/squareone/pull/808) [`9eccffa`](https://github.com/lsst-sqre/squareone/commit/9eccffaead551c3fc26abe06fa2211df734ad4db) Thanks [@jonathansick](https://github.com/jonathansick)! - Add a `rethrowReportWorthy` option so a server-side prefetch never hydrates an outage

  `reportingQueryFn` has a new `rethrowReportWorthy` option. With it, a report-worthy failure (contract drift, a 5xx, or server-side a network error or timeout) is still logged and reported, and is then rethrown instead of resolving to the fallback. An expected failure, such as the 401 or 403 of a visitor who is not signed in, still resolves to the fallback. The option defaults to false, so existing callers are unchanged.

  It is meant for server-side prefetches that are dehydrated into the page. A rejected query ends in TanStack Query's `error` state, which `dehydrate` leaves out by default, so the browser fetches the query itself instead of hydrating a fallback that stands in for an outage as fresh data.

  The query options that a server layout prefetches forward the option: `userInfoQueryOptions`, `loginInfoQueryOptions` and `userScopesQueryOptions` (both sources) through `AuthQueryConfig`, `broadcastsQueryOptions` through `BroadcastsQueryConfig`, and `discoveryQueryOptions` through `DiscoveryQueryConfig`. For discovery, the last good discovery document is still served server-side when there is one; only without one does a report-worthy failure reject rather than resolve to the empty discovery. In the browser, none of these options change.

### Patch Changes

- Updated dependencies [[`0bd39d8`](https://github.com/lsst-sqre/squareone/commit/0bd39d88a77ed0b9a65c59a274f217ad431d40cd), [`0bd39d8`](https://github.com/lsst-sqre/squareone/commit/0bd39d88a77ed0b9a65c59a274f217ad431d40cd), [`b949c7b`](https://github.com/lsst-sqre/squareone/commit/b949c7be89943ce185ee5cfa4f420b76bb9a18e6), [`bb9e6b1`](https://github.com/lsst-sqre/squareone/commit/bb9e6b13ff45fa6691548a522e4b2aa490b948a2), [`9eccffa`](https://github.com/lsst-sqre/squareone/commit/9eccffaead551c3fc26abe06fa2211df734ad4db)]:
  - @lsst-sqre/api-client-core@0.4.0
  - @lsst-sqre/repertoire-client@0.6.0

## 3.3.0

### Minor Changes

- [#816](https://github.com/lsst-sqre/squareone/pull/816) [`d772442`](https://github.com/lsst-sqre/squareone/commit/d77244222443954fdef55c738a2874b6b2eef44a) Thanks [@jonathansick](https://github.com/jonathansick)! - Keep the TAP `bytes_billed` and `disk` quotas when parsing user info

  `QuotaSchema` used to strip two fields of Gafaelfawr's user-info quota, so apps could not show them. It now keeps both:

  - `tap.<service>.bytes_billed`: the most data, in bytes, that the TAP service may scan to produce the user's query results in a 24-hour window. It is optional and nullable, so a Gafaelfawr that does not send it, or sends `null`, still parses. `concurrent` stays required. The TAP quota object is exported as `TapQuotaSchema`, with its `TapQuota` type.
  - `disk`: a mapping of filesystem mount points to disk quota allocations in bytes, such as `{ "/home": 32212254720 }`. A response without `disk` parses to `disk: {}`, as `api` and `tap` already default.

  `disk` is a required key of the parsed `Quota` type, so `Quota` literals in TypeScript code need a `disk` entry (`{}` where none applies).

  `mockUserInfo` now has a `/home` disk quota and two TAP quotas, `qserv` with a `bytes_billed` quota and `ssotap` without one.

## 3.2.2

### Patch Changes

- [#793](https://github.com/lsst-sqre/squareone/pull/793) [`128c779`](https://github.com/lsst-sqre/squareone/commit/128c779ed7402ef87051cb28ad43fc5471db9540) Thanks [@jonathansick](https://github.com/jonathansick)! - Refresh the vendored OpenAPI specs for the Gafaelfawr, Repertoire, and Times Square clients

  - `gafaelfawr-client`: re-vendored `openapi.json` at Gafaelfawr 0.1.dev1+g15b55f810 from data-dev (from 0.1.dev1+gb673b3daf). The `Quota`, `QuotaConfig`, and `TapQuota` schemas are now split into `-Input` and `-Output` variants, and `TapQuota` gained an optional nullable bytes-billed field (`bytes_billed` in responses). Two `operationId`s were renamed, the OIDC client schemas gained examples, and the spec now carries top-level tag descriptions. `QuotaSchema` strips unknown keys, so existing parsing is unchanged.
  - `repertoire-client`: re-vendored `openapi.json` at Repertoire 3.1.0 (from 3.0.0). The InfluxDB database schemas gained an optional nullable `description` field. `InfluxDatabaseSchema` strips unknown keys, so existing parsing is unchanged.
  - `times-square-client`: re-vendored `openapi.json` at Times Square 0.27.4.dev18+gcb2c91d92 (from 0.25.0). Only the prose description of the `html/events` endpoint changed.

- Updated dependencies [[`128c779`](https://github.com/lsst-sqre/squareone/commit/128c779ed7402ef87051cb28ad43fc5471db9540)]:
  - @lsst-sqre/repertoire-client@0.5.2

## 3.2.1

### Patch Changes

- Updated dependencies [[`4b6d221`](https://github.com/lsst-sqre/squareone/commit/4b6d2210a326e7df32ab3db431bd6eff8b1c12b6)]:
  - @lsst-sqre/repertoire-client@0.5.1

## 3.2.0

### Minor Changes

- [#723](https://github.com/lsst-sqre/squareone/pull/723) [`8ef9aeb`](https://github.com/lsst-sqre/squareone/commit/8ef9aeb7ed11fcced2cbab71a70908453e8af88e) Thanks [@jonathansick](https://github.com/jonathansick)! - `fetchUserInfo` and `fetchLoginInfo` accept an optional second argument, an `AuthRequestInit` with `headers` and `cache`, that is merged over their default `credentials: 'include'`. `AuthQueryConfig` has a new `headers` option that `userInfoQueryOptions` and `loginInfoQueryOptions` forward to the fetch, so a server component can prefetch a user's login info or user info by passing the incoming request's `cookie` header (`credentials: 'include'` sends no cookie outside a browser). When `headers` is set, or `isServer` is `true`, the fetch uses `cache: 'no-store'` so that a cookie-bearing response is never cached by Next's fetch layer. Browser calls that set neither option are unchanged.

- [#723](https://github.com/lsst-sqre/squareone/pull/723) [`c5f9b5d`](https://github.com/lsst-sqre/squareone/commit/c5f9b5d7212da687a21e40b9f29744e7c3fea840) Thanks [@jonathansick](https://github.com/jonathansick)! - Adds the signed-in user's scopes as a query of their own, apart from login info, so a server render can hydrate them from whichever source it has. `userScopesQueryOptions` (key `gafaelfawrKeys.userScopes()`, data `string[] | null`) derives the scopes from the login-info query by default, sharing one `GET /auth/api/v1/login` with every login-info observer; with `source: 'token-info'` it instead reads them from `GET /auth/api/v1/token-info` for the token in the forwarded `authorization` header, which is how a server behind a `GafaelfawrIngress` learns the user's scopes from the delegated internal token the ingress sends, since the ingress strips the session cookie that login info requires. The new `fetchTokenInfo(baseUrl, init)` client function backs that source, and the `useUserScopes(repertoireUrl, config)` hook exposes the query with `scopes` and `hasScope`. Failures degrade to `null` scopes, logged and reported as for login info.

- [#699](https://github.com/lsst-sqre/squareone/pull/699) [`4589fc6`](https://github.com/lsst-sqre/squareone/commit/4589fc60c884b64837c4c53029dbdae503ce77ae) Thanks [@jonathansick](https://github.com/jonathansick)! - Update zod from 3 to 4. The exported schemas and inferred types are unchanged, but `ZodError` instances thrown on API contract drift now have zod 4's shape. Record schemas declare their string keys explicitly, and ISO datetime and URL fields use the top-level `z.iso.datetime()` and `z.url()` validators. The file-factory lifecycle hooks are validated with `z.custom()` rather than the removed `z.function().args().returns()` chain, and nested config sections use `.prefault({})` so their inner defaults still apply. The test-data generators in the client packages now use `zod-schema-faker`, which supports zod 4, in place of `@anatine/zod-mock`.

### Patch Changes

- [#695](https://github.com/lsst-sqre/squareone/pull/695) [`99d9b58`](https://github.com/lsst-sqre/squareone/commit/99d9b588e3f103d29f0d955c1a50333579efc3c3) Thanks [@jonathansick](https://github.com/jonathansick)! - Update the test and Storybook toolchain to Vite 8, which builds with Rolldown and Oxc instead of Rollup and esbuild. `@vitejs/plugin-react` moves to 6 (which requires Vite 8) and jsdom moves from 26 to 30, now declared explicitly by every package whose tests run in a jsdom environment. The squareone unit-test project sets its JSX runtime through Vite's `oxc` option instead of the deprecated `esbuild` option, and squared's Vite config is renamed to `vite.config.mts` so it loads under Vite's upcoming native config loader.
- Updated dependencies [[`c72b855`](https://github.com/lsst-sqre/squareone/commit/c72b85509bc8df3f121aab4b4ca2fcd6f5795ad7), [`e74c24f`](https://github.com/lsst-sqre/squareone/commit/e74c24f10db40c5f71dd812fa6f754c60c0f78f3), [`6dd1547`](https://github.com/lsst-sqre/squareone/commit/6dd1547fd0ef6cd04148d111764851baa96f6ce7), [`c34f0ff`](https://github.com/lsst-sqre/squareone/commit/c34f0ffc78d90562564e8aff7c3a03d9996eb8f0), [`c1cd54d`](https://github.com/lsst-sqre/squareone/commit/c1cd54df79f4cdadcd65a42269bea3e7e9f54c80), [`99d9b58`](https://github.com/lsst-sqre/squareone/commit/99d9b588e3f103d29f0d955c1a50333579efc3c3), [`4589fc6`](https://github.com/lsst-sqre/squareone/commit/4589fc60c884b64837c4c53029dbdae503ce77ae)]:
  - @lsst-sqre/repertoire-client@0.5.0
  - @lsst-sqre/api-client-core@0.3.0

## 3.1.0

### Minor Changes

- [#678](https://github.com/lsst-sqre/squareone/pull/678) [`36894f0`](https://github.com/lsst-sqre/squareone/commit/36894f0f7fb2bac4dd92cda97e174b36397ca23d) Thanks [@jonathansick](https://github.com/jonathansick)! - Add the OpenID Connect client API surface to `@lsst-sqre/gafaelfawr-client`: `OIDCClientSchema`, `OIDCClientWithSecretSchema`, and `OIDCClientUpdateSchema`; the `fetchOidcClients` / `fetchOidcClient` / `createOidcClient` / `updateOidcClient` / `deleteOidcClient` functions; `oidcClientsQueryOptions` and `oidcClientQueryOptions` with the `['gafaelfawr', 'oidc-clients', url]` and `['gafaelfawr', 'oidc-client', url, id]` keys; the matching create/update/delete mutation configs; and the `useOidcClients`, `useOidcClient`, `useCreateOidcClient`, `useUpdateOidcClient`, and `useDeleteOidcClient` hooks. All calls send session credentials, mutations carry `x-csrf-token`, and failures surface as `GafaelfawrError` with the HTTP status.

  Gafaelfawr overloads 404 on this API, so the collection endpoints raise a distinguishable `OidcNotConfiguredError` ("this environment has no OpenID Connect server") while a per-client 404 stays an ordinary "no such client". `useOidcClients` exposes that as `isNotConfigured`, and `useOidcClient` exposes `isNotFound`. Unlike the ambient auth queries, these queries reject rather than degrading to a fallback — the admin UI has to tell "not configured" from "you lack `admin:oidc`" from "the request failed" — while still routing report-worthy failures through the shared `classifyError` / `reportError` path, and they do not retry 4xx responses.

  The package's vendored `openapi.json` is refreshed from the Gafaelfawr spec, and `fetch-openapi` temporarily points at `data-dev.lsst.cloud` — the OIDC client API has not reached `data.lsst.cloud` yet, so the script must move back once the release lands.

  `formatValidationError` now renders a location-less error as its bare message instead of prefixing it with `unknown:`, which Gafaelfawr's `ErrorModel` produces for whole-request errors such as a 403.

  The squareone dev server gains mocks for the new endpoints — `/auth/api/v1/oidc-clients` and `/auth/api/v1/oidc-clients/:clientId` rewrites backed by an in-memory store seeded from the package's shared fixtures, with a generated `client_secret` on create — and the `/dev` panel now lists `admin:oidc`, on by default, so the whole create/read/update/delete cycle (and its 403, 404, and 422 paths) is exercisable without a live Gafaelfawr.

## 3.0.1

### Patch Changes

- Updated dependencies [[`9f5604b`](https://github.com/lsst-sqre/squareone/commit/9f5604b8a0caf825fbb11211a203ac25eb186335)]:
  - @lsst-sqre/repertoire-client@0.4.1

## 3.0.0

### Minor Changes

- [#608](https://github.com/lsst-sqre/squareone/pull/608) [`58e6dbb`](https://github.com/lsst-sqre/squareone/commit/58e6dbbc5a43748b087839e0fec8977ddb09af53) Thanks [@jonathansick](https://github.com/jonathansick)! - Report handled-but-critical auth query errors to Sentry (DM-55604). The gafaelfawr-client `userInfoQueryOptions` and `loginInfoQueryOptions` now run through the shared `reportingQueryFn` from `@lsst-sqre/api-client-core`: they still degrade gracefully (empty user info / null login info on any failure, so `isLoggedIn=false` and null-login-info behavior are unchanged), but report-worthy failures (a `ZodError` from API contract drift, a 5xx, or a server-side network error) now invoke an injectable `reportError` hook, while expected auth failures (401/403) stay quiet. This means an API outage is no longer indistinguishable from "not logged in", and a silently-null `csrfToken` from a non-auth failure becomes operator-visible. Both query options gain `reportError` / `context` / `isServer` config keys (mirroring `broadcastsQueryOptions` and `discoveryQueryOptions`), exposed through a new `AuthQueryConfig` type; `@lsst-sqre/gafaelfawr-client` now re-exports the `Logger` type from `@lsst-sqre/api-client-core` so existing imports keep compiling. The `useUserInfo` and `useLoginInfo` hooks accept an optional query config and forward it to the query options.

  The squareone app now injects a Sentry-backed `makeReportError` reporter at the header's `Login` (user-info) and `UserMenu` (login-info) components — the app-wide chokepoints for these queries — so report-worthy auth-query failures reach Sentry tagged with `site`/`package` context.

### Patch Changes

- Updated dependencies [[`e41ac1f`](https://github.com/lsst-sqre/squareone/commit/e41ac1f152655e3241a44726dd79560d427ce967), [`9c50664`](https://github.com/lsst-sqre/squareone/commit/9c50664c7a78ed2f42b8a00accaa4437617c7883)]:
  - @lsst-sqre/api-client-core@0.2.0
  - @lsst-sqre/repertoire-client@0.4.0

## 2.0.0

### Patch Changes

- Updated dependencies [[`4a7c56a`](https://github.com/lsst-sqre/squareone/commit/4a7c56a1869677891ec9075314a08eb4d4289a92)]:
  - @lsst-sqre/repertoire-client@0.3.0

## 1.1.0

### Minor Changes

- [#443](https://github.com/lsst-sqre/squareone/pull/443) [`3ee4d61`](https://github.com/lsst-sqre/squareone/commit/3ee4d61e65f0a49fa0f2fa093528e6629564d140) Thanks [@jonathansick](https://github.com/jonathansick)! - Add a service-token mutation stack mirroring the user-token one, for creating
  Gafaelfawr **service** tokens via the admin endpoint.

  - `AdminTokenRequestSchema` / `AdminTokenRequest` — request schema for the admin
    endpoint (`username`, `token_type: "service"`, `scopes`, optional `expires` and
    identity metadata `name`/`email`/`uid`/`gid`/`groups`), reusing the existing
    `{ token }` `CreateTokenResponseSchema`. Service tokens take no name (Gafaelfawr
    rejects `token_name` on this path).
  - `createServiceToken(request, csrfToken, baseUrl)` — `POST {base}/tokens` (the
    admin route, not the per-user `{base}/users/{username}/tokens`) with an
    `x-csrf-token` header.
  - `createServiceTokenMutationConfig` + `useCreateServiceToken()` — the hook
    sources the CSRF token from `useLoginInfo`, surfaces failures as
    `TokenCreationError`, and invalidates the bot user's token list on success.

## 1.0.0

### Minor Changes

- [#385](https://github.com/lsst-sqre/squareone/pull/385) [`b2ab600`](https://github.com/lsst-sqre/squareone/commit/b2ab6001c0a1fb04f749ea0591c20833568e0b4e) Thanks [@jonathansick](https://github.com/jonathansick)! - Add optional structured logger injection to client packages

  - Added a `Logger` type to each client package (`repertoire-client`, `semaphore-client`, `gafaelfawr-client`, `times-square-client`) matching pino's `(obj, msg)` calling convention
  - All `console.log`, `console.error`, and `console.warn` calls replaced with structured logger calls using `debug`, `error`, and `warn` levels
  - Logger is accepted as an optional parameter; when omitted, a console-based default preserves existing behavior for client-side and test usage
  - squareone's server-side layout now passes its pino logger to `discoveryQueryOptions`, `fetchServiceDiscovery`, and `broadcastsQueryOptions` for structured JSON output on GKE

- [#368](https://github.com/lsst-sqre/squareone/pull/368) [`65ba6a5`](https://github.com/lsst-sqre/squareone/commit/65ba6a562d9fced7bce8a9f9074c1f3919af9e38) Thanks [@jonathansick](https://github.com/jonathansick)! - New `@lsst-sqre/gafaelfawr-client` package for Gafaelfawr authentication API

  This package provides a reusable client for the Gafaelfawr authentication API with TanStack Query integration:

  - **Zod schemas** for runtime validation of user info, tokens, and login responses
  - **React hooks** for common operations:
    - `useUserInfo` - Fetch authenticated user information
    - `useLoginInfo` - Get CSRF token and available scopes
    - `useUserTokens` - List user's access tokens
    - `useTokenDetails` - Get details of a specific token
    - `useCreateToken` - Create new user tokens
    - `useDeleteToken` - Revoke user tokens
    - `useTokenChangeHistory` - Paginated token change history with infinite scroll
    - `useGafaelfawrUrl` - Resolve Gafaelfawr URL from repertoire service discovery
  - **Query helpers** (`UserInfoQuery`, `LoginInfoQuery`, `TokenListQuery`) for convenient data access
  - **Mock data** and test utilities for development and testing

  The package integrates with `@lsst-sqre/repertoire-client` for dynamic URL resolution based on service discovery.

### Patch Changes

- Updated dependencies [[`b2ab600`](https://github.com/lsst-sqre/squareone/commit/b2ab6001c0a1fb04f749ea0591c20833568e0b4e), [`8d837f6`](https://github.com/lsst-sqre/squareone/commit/8d837f68b671f2f4ecafd41cc3d97ab4958c0baa), [`5dba6a8`](https://github.com/lsst-sqre/squareone/commit/5dba6a88de1bba974ef796b0b8a5c3cc65803867)]:
  - @lsst-sqre/repertoire-client@0.2.0
