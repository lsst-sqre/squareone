# @lsst-sqre/api-client-core

## 0.4.0

### Minor Changes

- [#808](https://github.com/lsst-sqre/squareone/pull/808) [`0bd39d8`](https://github.com/lsst-sqre/squareone/commit/0bd39d88a77ed0b9a65c59a274f217ad431d40cd) Thanks [@jonathansick](https://github.com/jonathansick)! - Time out server-side calls in `reportingQueryFn`

  Server-side, each call of a `reportingQueryFn` query function now has a timeout: 5 seconds by default (exported as `DEFAULT_SERVER_TIMEOUT_MS`), or the new `timeoutMs` option. The timeout bounds the whole call, so the retry of a connection failure gets only the time left and the call never takes longer than `timeoutMs`. `fetchFn` receives an `AbortSignal` for the call as its argument. When the timeout runs out, that signal is aborted, so a `fetchFn` that passes it to `fetch` cancels the request, and the call fails with the new `QueryTimeoutError` even if `fetchFn` ignores the signal. A hung upstream therefore costs a server render at most the timeout instead of stalling it.

  A `timeoutMs` that is not a positive, finite number (`0`, a negative number, `NaN` or `Infinity`) disables the timeout, rather than the 1 ms Node clamps such a timer to, which would fail every call at once.

  A timeout is a server-side network-level failure: it is logged as an error, reported through `reportError` and the fallback is returned. It is not retried, unlike a connection failure. `QueryTimeoutError` has its own `name`, so reporters that group errors by name keep timeouts apart from `TypeError: fetch failed` connection resets.

  In the browser there is no timeout and `fetchFn` receives no signal. Existing `fetchFn` functions that take no arguments keep working; pass the signal on to `fetch` to have the request cancelled.

- [#808](https://github.com/lsst-sqre/squareone/pull/808) [`bb9e6b1`](https://github.com/lsst-sqre/squareone/commit/bb9e6b13ff45fa6691548a522e4b2aa490b948a2) Thanks [@jonathansick](https://github.com/jonathansick)! - Retry server-side connection failures once in `reportingQueryFn`

  When a server-side fetch fails because its connection failed or dropped, `reportingQueryFn` now retries it once, immediately. A connection failure is the `TypeError` that `fetch` rejects with when its `cause` carries one of the codes `ECONNRESET`, `ECONNREFUSED`, `ECONNABORTED`, `EPIPE` or `UND_ERR_SOCKET`, such as `TypeError: fetch failed` caused by `read ECONNRESET`. If the retry succeeds, its value is returned, the first failure is logged as a warning with the call-site context, and nothing is reported, so a single dropped connection during a server render no longer reaches Sentry. If the retry fails as well, the existing failure path runs once for the retry's error: it is logged as an error, reported if report-worthy, and the fallback is returned.

  Nothing else is retried: not HTTP errors (4xx and 5xx), contract drift or timeouts, nor other network-level failures that would fail the same way again, such as the `SyntaxError` from parsing an HTML error page as JSON or the `TypeError` for a URL that can't be parsed. Which errors are report-worthy is unchanged, and browser behaviour is unchanged. Query options built on `reportingQueryFn` get the retry without any changes.

- [#808](https://github.com/lsst-sqre/squareone/pull/808) [`9eccffa`](https://github.com/lsst-sqre/squareone/commit/9eccffaead551c3fc26abe06fa2211df734ad4db) Thanks [@jonathansick](https://github.com/jonathansick)! - Add a `rethrowReportWorthy` option so a server-side prefetch never hydrates an outage

  `reportingQueryFn` has a new `rethrowReportWorthy` option. With it, a report-worthy failure (contract drift, a 5xx, or server-side a network error or timeout) is still logged and reported, and is then rethrown instead of resolving to the fallback. An expected failure, such as the 401 or 403 of a visitor who is not signed in, still resolves to the fallback. The option defaults to false, so existing callers are unchanged.

  It is meant for server-side prefetches that are dehydrated into the page. A rejected query ends in TanStack Query's `error` state, which `dehydrate` leaves out by default, so the browser fetches the query itself instead of hydrating a fallback that stands in for an outage as fresh data.

  The query options that a server layout prefetches forward the option: `userInfoQueryOptions`, `loginInfoQueryOptions` and `userScopesQueryOptions` (both sources) through `AuthQueryConfig`, `broadcastsQueryOptions` through `BroadcastsQueryConfig`, and `discoveryQueryOptions` through `DiscoveryQueryConfig`. For discovery, the last good discovery document is still served server-side when there is one; only without one does a report-worthy failure reject rather than resolve to the empty discovery. In the browser, none of these options change.

## 0.3.0

### Minor Changes

- [#699](https://github.com/lsst-sqre/squareone/pull/699) [`4589fc6`](https://github.com/lsst-sqre/squareone/commit/4589fc60c884b64837c4c53029dbdae503ce77ae) Thanks [@jonathansick](https://github.com/jonathansick)! - Update zod from 3 to 4. The exported schemas and inferred types are unchanged, but `ZodError` instances thrown on API contract drift now have zod 4's shape. Record schemas declare their string keys explicitly, and ISO datetime and URL fields use the top-level `z.iso.datetime()` and `z.url()` validators. The file-factory lifecycle hooks are validated with `z.custom()` rather than the removed `z.function().args().returns()` chain, and nested config sections use `.prefault({})` so their inner defaults still apply. The test-data generators in the client packages now use `zod-schema-faker`, which supports zod 4, in place of `@anatine/zod-mock`.

## 0.2.0

### Minor Changes

- [#608](https://github.com/lsst-sqre/squareone/pull/608) [`e41ac1f`](https://github.com/lsst-sqre/squareone/commit/e41ac1f152655e3241a44726dd79560d427ce967) Thanks [@jonathansick](https://github.com/jonathansick)! - Add the `@lsst-sqre/api-client-core` workspace package (DM-55604): the single source of truth for the shared `Logger` type, an error classifier that distinguishes expected errors (HTTP 401/403) from report-worthy ones (ZodError contract drift, HTTP 5xx, plus server-side network failures — log-only in the browser), and a `reportingQueryFn` wrapper that returns a caller-supplied benign fallback on any failure while logging all failures and invoking an injected, Sentry-agnostic `reportError(err, context)` hook for report-worthy ones.
