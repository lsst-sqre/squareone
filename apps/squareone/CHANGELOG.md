# squareone

## 0.44.2

### Patch Changes

- [#901](https://github.com/lsst-sqre/squareone/pull/901) [`54129c1`](https://github.com/lsst-sqre/squareone/commit/54129c1f5162f8ec302f367bd7151fbc36e2a221) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump github/codeql-action from 4.39.5 to 4.39.7 in the actions group

## 0.44.1

### Patch Changes

- [#896](https://github.com/lsst-sqre/squareone/pull/896) [`1759f80`](https://github.com/lsst-sqre/squareone/commit/1759f80a047693ffb50f895df534599eca75294a) Thanks [@jonathansick](https://github.com/jonathansick)! - Rename the `dp2` dataset to "Data Preview 2" (was "Early Data Preview 2") on the `/docs` and `/api-aspect` pages. The name appears on the dataset card from `<DatasetDocsCards>` on `/docs` and on the dataset heading on `/api-aspect`. The dataset description shown alongside it comes from Repertoire service discovery, which is configured in Phalanx.

## 0.44.0

### Minor Changes

- [#894](https://github.com/lsst-sqre/squareone/pull/894) [`0434f87`](https://github.com/lsst-sqre/squareone/commit/0434f874c00702c00ddabe1f138c05a3cbbfe4c3) Thanks [@jonathansick](https://github.com/jonathansick)! - Link to the Quotas page from the user menu

  The header's user menu now has a "Quotas" item that opens the `/settings/quotas` page. It sits after "Settings" and "Notifications" and before "Admin" and "Log out". The page itself has not moved: it is still part of the Settings section and listed in that section's sidebar navigation.

### Patch Changes

- [#893](https://github.com/lsst-sqre/squareone/pull/893) [`ee0a783`](https://github.com/lsst-sqre/squareone/commit/ee0a783937e902fa96fc31a8a41c62af81d9dea9) Thanks [@jonathansick](https://github.com/jonathansick)! - Show the TAP `bytes_processed` quota as "Data scanned" on the quotas page

  The "Data scanned" section of the `/settings/quotas` page now lists each TAP service's `bytes_processed` quota from Gafaelfawr rather than its `bytes_billed` quota. A TAP service without a `bytes_processed` quota is listed under "Concurrent queries" only, whatever its `bytes_billed` quota, and the section is hidden when no TAP service has one. The section's title, description, row order, and size formatting are unchanged.

- [#858](https://github.com/lsst-sqre/squareone/pull/858) [`977a0b3`](https://github.com/lsst-sqre/squareone/commit/977a0b3d3db21df06124e790f17708149ef2e424) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump terser from 5.49.2 to 5.51.4

- [#858](https://github.com/lsst-sqre/squareone/pull/858) [`977a0b3`](https://github.com/lsst-sqre/squareone/commit/977a0b3d3db21df06124e790f17708149ef2e424) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump ws from 8.21.3 to 8.23.1
- Updated dependencies [[`6201b32`](https://github.com/lsst-sqre/squareone/commit/6201b3277fc07d775b9fd75f089584c1840c2af1)]:
  - @lsst-sqre/gafaelfawr-client@3.5.0

## 0.43.0

### Minor Changes

- [#808](https://github.com/lsst-sqre/squareone/pull/808) [`2caf0a2`](https://github.com/lsst-sqre/squareone/commit/2caf0a2962bea277ab411385bcecaa8ddf0f3ae1) Thanks [@jonathansick](https://github.com/jonathansick)! - Add a health check endpoint at `GET /healthz`

  The endpoint answers `200` with `{"status": "ok", "version": ..., "revision": ...}`, the same build identity that the `squareone:version` and `squareone:revision` meta tags publish, and sends `Cache-Control: no-store`. It is intended as the target of the Kubernetes liveness and readiness probes.

  The check is deliberately shallow: it makes no requests to Repertoire, Semaphore or Gafaelfawr and does not read the app configuration, so it fails only when the Squareone process itself stops serving. Probing `/` instead server-renders the home page, which makes several upstream requests on every probe, so a slow or reset connection to another service could fail the probe and restart a healthy pod. Switch the Phalanx probes to `/healthz` only after deploying a Squareone release that includes it.

  Requests to `/healthz` are never traced in Sentry, whatever `SENTRY_TRACES_SAMPLE_RATE` is set to, so that environments tracing every request don't record a transaction for every probe. Other requests are sampled as before, at `SENTRY_TRACES_SAMPLE_RATE` or following an upstream service's sampling decision, and error reporting is unchanged.

### Patch Changes

- [#853](https://github.com/lsst-sqre/squareone/pull/853) [`db33931`](https://github.com/lsst-sqre/squareone/commit/db33931e54baf85016f03f722c2cc6f412c494b9) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump cross-spawn from 7.0.6 to 7.1.2

- [#808](https://github.com/lsst-sqre/squareone/pull/808) [`b949c7b`](https://github.com/lsst-sqre/squareone/commit/b949c7be89943ce185ee5cfa4f420b76bb9a18e6) Thanks [@jonathansick](https://github.com/jonathansick)! - A hung Repertoire delays a page render by about 5 seconds at most, and an unavailable one no longer empties service discovery

  Every server-side service discovery lookup is now bounded, not only the layout's discovery prefetch: the lookup for config defaults (`siteName`, `environmentName`, `baseUrl` and `timesSquareUrl`), the broadcasts prefetch and the pages that render from discovery. After a lookup times out, the others in the same render, and in renders over the next 5 seconds, don't wait again, so a render waits for one timeout in total rather than one per lookup.

  While Repertoire is unavailable, the server keeps serving the last discovery document it received, however old, instead of falling back to empty discovery and the config fallbacks. Such failures are still logged, and the discovery prefetch still retries a single connection reset and reports lasting failures to Sentry as before.

- [#836](https://github.com/lsst-sqre/squareone/pull/836) [`f134eaa`](https://github.com/lsst-sqre/squareone/commit/f134eaa9e5def977472aa246bcc69f54261ac7a9) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump github/codeql-action from 4.39.1 to 4.39.5 in the actions group

- [#834](https://github.com/lsst-sqre/squareone/pull/834) [`660cd22`](https://github.com/lsst-sqre/squareone/commit/660cd22c1c8585b79c5b0c36467ebf1e3c5ac7e9) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump glob from 14.0.4 to 14.0.7

- [#838](https://github.com/lsst-sqre/squareone/pull/838) [`76b9dc4`](https://github.com/lsst-sqre/squareone/commit/76b9dc4e2ea025dc8171f576086788914f3730d7) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump node from 24.22.2-alpine to 24.22.3-alpine in /apps/squareone in the docker group across 1 directory

- [#808](https://github.com/lsst-sqre/squareone/pull/808) [`0bd39d8`](https://github.com/lsst-sqre/squareone/commit/0bd39d88a77ed0b9a65c59a274f217ad431d40cd) Thanks [@jonathansick](https://github.com/jonathansick)! - Server-side prefetches give up after 5 seconds, and an upstream outage is no longer hydrated into the page

  The server-side prefetches of service discovery, broadcasts, user info and user scopes now abort a request to Repertoire, Semaphore or Gafaelfawr that hasn't answered within 5 seconds, so a hung service no longer stalls page rendering. The 5 seconds include the single retry of a reset connection, so no prefetch waits longer. The timeout is reported to Sentry as a `QueryTimeoutError`, and it isn't retried. Each upstream's timeouts form their own Sentry issue, fingerprinted by the prefetch's `site` tag, apart from connection resets (`TypeError: fetch failed`).

  When one of these prefetches fails with a timeout, a network error, a 5xx or an invalid response, the failure is logged and reported as before, but its fallback is no longer hydrated into the page as fresh data. Instead the query is left out of the page and the browser fetches it itself. Previously a signed-in user whose Gafaelfawr request was merely slow was hydrated as logged out, and on pages that require a login was sent to log in; a Repertoire outage with no earlier discovery document hydrated empty service discovery, which showed no services until a reload; and a Semaphore outage hid broadcasts until the next poll. An anonymous visitor's 401 from Gafaelfawr still hydrates as logged out, and while Repertoire is unavailable the last discovery document the server received is still hydrated.

- Updated dependencies [[`0bd39d8`](https://github.com/lsst-sqre/squareone/commit/0bd39d88a77ed0b9a65c59a274f217ad431d40cd), [`0bd39d8`](https://github.com/lsst-sqre/squareone/commit/0bd39d88a77ed0b9a65c59a274f217ad431d40cd), [`b949c7b`](https://github.com/lsst-sqre/squareone/commit/b949c7be89943ce185ee5cfa4f420b76bb9a18e6), [`bb9e6b1`](https://github.com/lsst-sqre/squareone/commit/bb9e6b13ff45fa6691548a522e4b2aa490b948a2), [`9eccffa`](https://github.com/lsst-sqre/squareone/commit/9eccffaead551c3fc26abe06fa2211df734ad4db)]:
  - @lsst-sqre/api-client-core@0.4.0
  - @lsst-sqre/repertoire-client@0.6.0
  - @lsst-sqre/semaphore-client@0.8.0
  - @lsst-sqre/gafaelfawr-client@3.4.0
  - @lsst-sqre/times-square-client@3.2.3

## 0.42.1

### Patch Changes

- [#819](https://github.com/lsst-sqre/squareone/pull/819) [`f1255b4`](https://github.com/lsst-sqre/squareone/commit/f1255b49033071affdea6072c4e5be6f03a8edce) Thanks [@jonathansick](https://github.com/jonathansick)! - Rename two datasets on the `/docs` and `/api-aspect` pages. The `dp2` dataset is now "Early Data Preview 2" (was "Data Preview 2") and the `prompt` dataset is now "Prompt Products Preview" (was "Prompt Products"). The names appear on the dataset cards from `<DatasetDocsCards>` on `/docs` and on the dataset headings on `/api-aspect`.

## 0.42.0

### Minor Changes

- [#816](https://github.com/lsst-sqre/squareone/pull/816) [`61c077e`](https://github.com/lsst-sqre/squareone/commit/61c077e0629690bebbc0785f10e0cb50bde2e3ab) Thanks [@jonathansick](https://github.com/jonathansick)! - Show TAP data-scanned quotas on the quotas page

  The `/settings/quotas` page has a new "Data scanned" section, between "Concurrent queries" and "Rate limits", that lists the user's per-TAP-service `bytes_billed` quota from Gafaelfawr: the total amount of data each service may scan to produce the user's query results within a 24-hour period. Rows are keyed by TAP service name, sorted by name, and show the limit in binary units with IEC labels, such as `10 GiB` for a quota of 10737418240 bytes. A TAP service without a `bytes_billed` quota is listed under "Concurrent queries" only, and the section is hidden when no TAP service has one. The "Concurrent queries" rows are unchanged.

- [#816](https://github.com/lsst-sqre/squareone/pull/816) [`a7363dd`](https://github.com/lsst-sqre/squareone/commit/a7363ddc3cbd32c2b4a56ac997ef5b8cccc68d65) Thanks [@jonathansick](https://github.com/jonathansick)! - Show storage quotas on the quotas page

  The `/settings/quotas` page has a new "Storage" section, directly below "Notebooks", that lists the user's disk quota for each filesystem mount from Gafaelfawr, one row per mount point sorted by mount point. Mount points are shown in a monospace font. Sizes are shown in binary units with IEC labels, such as `30 GiB` for a `/home` quota of 32212254720 bytes. The section is hidden when the user has no disk quotas.

### Patch Changes

- [#816](https://github.com/lsst-sqre/squareone/pull/816) [`7facef8`](https://github.com/lsst-sqre/squareone/commit/7facef8d54065e656ab4a5cf105530e64e57e7a4) Thanks [@jonathansick](https://github.com/jonathansick)! - Clarify the units of rate limits and notebook memory on the quotas page

  On the `/settings/quotas` page, each "Rate limits" row now states its limit as a rate, such as `100 requests/minute` (or `1 request/minute` for a limit of one), rather than `100 requests`. Documentation links still follow the limit. The notebook "Memory" row is now labelled `GiB` instead of `GB`, matching the binary units of Gafaelfawr's notebook memory quota and the IEC labels of the new Storage and Data scanned sections; the number shown is unchanged.

- Updated dependencies [[`d772442`](https://github.com/lsst-sqre/squareone/commit/d77244222443954fdef55c738a2874b6b2eef44a)]:
  - @lsst-sqre/gafaelfawr-client@3.3.0

## 0.41.4

### Patch Changes

- [#800](https://github.com/lsst-sqre/squareone/pull/800) [`14e200c`](https://github.com/lsst-sqre/squareone/commit/14e200ceb5004ed87fcc3ffe66636c5f88106123) Thanks [@jonathansick](https://github.com/jonathansick)! - Complete the migration to the Sentry SDK v11 file layout

  The Next.js instrumentation hooks now live in `src/` next to the `app` directory (`src/instrumentation.ts` and `src/instrumentation-client.js`). This is the location that Next.js and the Sentry SDK expect when the app uses a `src` directory, and it removes the "Could not find an instrumentation file next to your src/app directory" warning that the server logged on every start.

  React component name annotation is now configured through the top-level `reactComponentAnnotation` build option, replacing the deprecated `webpack.reactComponentAnnotation`. Since Squareone builds with Turbopack, this turns component annotation on for production builds for the first time: rendered elements carry `data-sentry-component` attributes, which give Sentry breadcrumbs and session replays readable component names.

## 0.41.3

### Patch Changes

- [#792](https://github.com/lsst-sqre/squareone/pull/792) [`2f497c0`](https://github.com/lsst-sqre/squareone/commit/2f497c023703a376cc1a6f6476d8d612be7e7adb) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @biomejs/biome from 2.5.14 to 2.6.3

- [#795](https://github.com/lsst-sqre/squareone/pull/795) [`c3cf8f1`](https://github.com/lsst-sqre/squareone/commit/c3cf8f1700fe038828672ca760e8c4471d5fc8cd) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @sentry/nextjs from 10.58.0 to 11.12.0

- [#792](https://github.com/lsst-sqre/squareone/pull/792) [`2f497c0`](https://github.com/lsst-sqre/squareone/commit/2f497c023703a376cc1a6f6476d8d612be7e7adb) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @turbo/gen from 2.11.4 to 2.11.10

- [#794](https://github.com/lsst-sqre/squareone/pull/794) [`13efc7d`](https://github.com/lsst-sqre/squareone/commit/13efc7d31489e49594e6a18b9169f3c18788f74c) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump fast-copy from 4.0.2 to 4.3.1

- [#796](https://github.com/lsst-sqre/squareone/pull/796) [`e838486`](https://github.com/lsst-sqre/squareone/commit/e838486297b22bf60bb2d0010da821fa901e2fc4) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump fast-uri from 3.1.5 to 3.1.9

- [#789](https://github.com/lsst-sqre/squareone/pull/789) [`33cb89b`](https://github.com/lsst-sqre/squareone/commit/33cb89b846d006d3870eb060a0084ed141c4283c) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump github/codeql-action from 4.38.2 to 4.39.1 in the actions group

- [#798](https://github.com/lsst-sqre/squareone/pull/798) [`009e12e`](https://github.com/lsst-sqre/squareone/commit/009e12e7dce2bd8b467839421cf31a201909645a) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump glob from 13.0.6 to 14.0.2

- [#794](https://github.com/lsst-sqre/squareone/pull/794) [`13efc7d`](https://github.com/lsst-sqre/squareone/commit/13efc7d31489e49594e6a18b9169f3c18788f74c) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump js-yaml from 5.2.3 to 5.4.1

- [#794](https://github.com/lsst-sqre/squareone/pull/794) [`13efc7d`](https://github.com/lsst-sqre/squareone/commit/13efc7d31489e49594e6a18b9169f3c18788f74c) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump launch-editor from 2.14.1 to 2.14.2

- [#794](https://github.com/lsst-sqre/squareone/pull/794) [`13efc7d`](https://github.com/lsst-sqre/squareone/commit/13efc7d31489e49594e6a18b9169f3c18788f74c) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump next from 16.3.3 to 16.4.1

- [#790](https://github.com/lsst-sqre/squareone/pull/790) [`446b672`](https://github.com/lsst-sqre/squareone/commit/446b672cf0bba2f532601c5cfce7d9e6690543d3) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump node from 24.21.0-alpine to 24.22.2-alpine in /apps/squareone in the docker group across 1 directory

- [#792](https://github.com/lsst-sqre/squareone/pull/792) [`2f497c0`](https://github.com/lsst-sqre/squareone/commit/2f497c023703a376cc1a6f6476d8d612be7e7adb) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump playwright from 1.63.0 to 1.64.1

- [#794](https://github.com/lsst-sqre/squareone/pull/794) [`13efc7d`](https://github.com/lsst-sqre/squareone/commit/13efc7d31489e49594e6a18b9169f3c18788f74c) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump postcss-selector-parser from 7.1.0 to 7.2.0

- [#799](https://github.com/lsst-sqre/squareone/pull/799) [`532b97e`](https://github.com/lsst-sqre/squareone/commit/532b97e72b058b6a80fde9ff09934ab46f5c8ee0) Thanks [@dependabot](https://github.com/apps/dependabot)! - Migrate to the Sentry JavaScript SDK v11. `withSentryConfig` is now imported from `@sentry/nextjs/config`, and the removed `enableLogs` and `hideSourceMaps` options are gone (server-side pino logs still reach Sentry Logs through `pinoIntegration`). Every `Sentry.init()` now sets an explicit `dataCollection` baseline matching the v10 defaults, so the SDK's new permissive defaults do not start sending cookies, user info, or request and response bodies to Sentry.

- [#794](https://github.com/lsst-sqre/squareone/pull/794) [`13efc7d`](https://github.com/lsst-sqre/squareone/commit/13efc7d31489e49594e6a18b9169f3c18788f74c) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump sharp from 0.35.4 to 0.35.5

- [#794](https://github.com/lsst-sqre/squareone/pull/794) [`13efc7d`](https://github.com/lsst-sqre/squareone/commit/13efc7d31489e49594e6a18b9169f3c18788f74c) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump shell-quote from 1.10.0 to 1.12.0

- [#794](https://github.com/lsst-sqre/squareone/pull/794) [`13efc7d`](https://github.com/lsst-sqre/squareone/commit/13efc7d31489e49594e6a18b9169f3c18788f74c) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump source-map-js from 1.2.1 to 1.2.2

- [#792](https://github.com/lsst-sqre/squareone/pull/792) [`2f497c0`](https://github.com/lsst-sqre/squareone/commit/2f497c023703a376cc1a6f6476d8d612be7e7adb) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump turbo from 2.11.4 to 2.11.10

- [#792](https://github.com/lsst-sqre/squareone/pull/792) [`2f497c0`](https://github.com/lsst-sqre/squareone/commit/2f497c023703a376cc1a6f6476d8d612be7e7adb) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump vite from 8.3.1 to 8.3.5

- [#792](https://github.com/lsst-sqre/squareone/pull/792) [`2f497c0`](https://github.com/lsst-sqre/squareone/commit/2f497c023703a376cc1a6f6476d8d612be7e7adb) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump webpack from 5.111.1 to 5.112.2

- [#797](https://github.com/lsst-sqre/squareone/pull/797) [`fdaa2bf`](https://github.com/lsst-sqre/squareone/commit/fdaa2bf41380289d10da0713b8c6498a2797ee80) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump zod from 4.5.4 to 4.6.6 in the security-patch group across 1 directory
- Updated dependencies [[`128c779`](https://github.com/lsst-sqre/squareone/commit/128c779ed7402ef87051cb28ad43fc5471db9540)]:
  - @lsst-sqre/gafaelfawr-client@3.2.2
  - @lsst-sqre/repertoire-client@0.5.2
  - @lsst-sqre/times-square-client@3.2.2

## 0.41.2

### Patch Changes

- [#785](https://github.com/lsst-sqre/squareone/pull/785) [`deb4944`](https://github.com/lsst-sqre/squareone/commit/deb494488532ceab7119b2d2de7c29e0913e3a3b) Thanks [@jonathansick](https://github.com/jonathansick)! - Correct the `/admin` overview's Applications section. It was a table that joined each Phalanx application to the Repertoire UI and API services of the same name, plus a hand-maintained alias map, but discovery's `applications` list and its `services` maps are separate namespaces: many services belong to no application of the same name, so the joined rows were misleading. The section is now a compact, alphabetical, multi-column list of the enabled applications with a count, each linking to its page in the Phalanx documentation (`https://phalanx.lsst.io/applications/<name>/`), and it says "Service discovery lists no applications." when discovery lists none. The services now have a section of their own: a new Services table, after the Applications list, lists every UI and API service in discovery's `services.ui` and `services.internal` maps, with sortable Service and Kind (`UI` / `API`) columns and a detail row of each service's title, URL, required scopes, and Documentation and OpenAPI links. A filter narrows the table by service name or title with a live count ("3 of 21 services"); under Repertoire 2.x a row shows just the service's URL (and its OpenAPI link, if any), and with no services the section says "Service discovery lists no services." The overview's sections are now Environment, Operator links, Applications, Services, Datasets, and InfluxDB databases.

## 0.41.1

### Patch Changes

- [#757](https://github.com/lsst-sqre/squareone/pull/757) [`60a3af8`](https://github.com/lsst-sqre/squareone/commit/60a3af8d9610345fa572ef73fde298f311a900db) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @biomejs/biome from 2.5.12 to 2.5.14

- [#757](https://github.com/lsst-sqre/squareone/pull/757) [`60a3af8`](https://github.com/lsst-sqre/squareone/commit/60a3af8d9610345fa572ef73fde298f311a900db) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @changesets/cli from 3.0.2 to 3.0.3

- [#757](https://github.com/lsst-sqre/squareone/pull/757) [`60a3af8`](https://github.com/lsst-sqre/squareone/commit/60a3af8d9610345fa572ef73fde298f311a900db) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @turbo/gen from 2.10.12 to 2.11.4

- [#781](https://github.com/lsst-sqre/squareone/pull/781) [`e63ffcc`](https://github.com/lsst-sqre/squareone/commit/e63ffcc8a7b2e8bcab48323e419b70870decb817) Thanks [@jonathansick](https://github.com/jonathansick)! - Fix "Invalid CSRF token" errors on every Gafaelfawr and Semaphore mutation (creating and deleting tokens, service tokens, and OIDC clients, and marking notifications read) for a freshly signed-in user. Since 0.40.0 the root layout fetched Gafaelfawr login info on the server and hydrated it into the browser, but Gafaelfawr mints the CSRF token on a session's first `GET /auth/api/v1/login` and persists it only through that response's `Set-Cookie`, which a server-side request discards, so the hydrated token never matched the browser's cookie. The layout now dehydrates its query cache through a new `dehydrateLayoutState` helper that never includes the login-info entry, and the `prefetchLoginInfo` prefetch is removed. Pages that mutate fetch login info from the browser on first mount, as before 0.40.0, so the cookie and the cached token are minted together; the token and OIDC client forms show their loading state for that one round trip on a first visit. The user's scopes and user info are still hydrated, so the header still gates Portal, Notebooks, and the Apps menu on first paint.

- [#757](https://github.com/lsst-sqre/squareone/pull/757) [`60a3af8`](https://github.com/lsst-sqre/squareone/commit/60a3af8d9610345fa572ef73fde298f311a900db) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump playwright from 1.62.1 to 1.63.0

- [#757](https://github.com/lsst-sqre/squareone/pull/757) [`60a3af8`](https://github.com/lsst-sqre/squareone/commit/60a3af8d9610345fa572ef73fde298f311a900db) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump turbo from 2.10.12 to 2.11.4

- [#757](https://github.com/lsst-sqre/squareone/pull/757) [`60a3af8`](https://github.com/lsst-sqre/squareone/commit/60a3af8d9610345fa572ef73fde298f311a900db) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump vite from 8.2.2 to 8.3.1

## 0.41.0

### Minor Changes

- [#776](https://github.com/lsst-sqre/squareone/pull/776) [`4b6d221`](https://github.com/lsst-sqre/squareone/commit/4b6d2210a326e7df32ab3db431bd6eff8b1c12b6) Thanks [@jonathansick](https://github.com/jonathansick)! - The `timesSquareUrl` configuration key now defaults from Repertoire service discovery, so it no longer needs to be set for each Phalanx environment. When it is omitted, Squareone uses the Times Square internal service URL from discovery (`services.internal.times-square.url`, without the trailing slash), which discovery lists only in environments where Times Square is deployed. This works with Repertoire 2.x as well as 3.x. An explicitly configured `timesSquareUrl` still takes precedence, and the `/times-square/` pages are disabled (404) only when neither the configuration nor discovery provides a URL.

### Patch Changes

- Updated dependencies [[`4b6d221`](https://github.com/lsst-sqre/squareone/commit/4b6d2210a326e7df32ab3db431bd6eff8b1c12b6)]:
  - @lsst-sqre/repertoire-client@0.5.1
  - @lsst-sqre/gafaelfawr-client@3.2.1
  - @lsst-sqre/times-square-client@3.2.1

## 0.40.0

### Minor Changes

- [#766](https://github.com/lsst-sqre/squareone/pull/766) [`c34f0ff`](https://github.com/lsst-sqre/squareone/commit/c34f0ffc78d90562564e8aff7c3a03d9996eb8f0) Thanks [@jonathansick](https://github.com/jonathansick)! - `/admin` is now an overview of the environment, built from Repertoire service discovery. This page provides links to key operations apps like Argo CD, information about the applications deployed in the environment, along with available datasets and any InfluxDB database.

  A new `/admin/discovery` page shows the raw Repertoire service discovery document as pretty-printed, syntax-highlighted JSON, with line numbers and a button that copies the JSON. It links to the document's URL, notes that Squareone caches service discovery for 5 minutes, and has a Refetch button that loads the latest document from Repertoire. The admin sidebar lists "Service discovery" last for everyone who can reach the admin section. Like the overview, the page needs no new configuration, says so when service discovery is not configured, and warns, with a button to try again, when discovery can't be loaded.

- [#723](https://github.com/lsst-sqre/squareone/pull/723) [`ab9de44`](https://github.com/lsst-sqre/squareone/commit/ab9de44686b57d8c054215ddcffe4f47e0b81063) Thanks [@jonathansick](https://github.com/jonathansick)! - On the `/api-aspect` page, API endpoints for services that Squareone doesn't curate now use Repertoire service discovery metadata. An endpoint is labelled by the service's discovery title instead of its raw service name, and a book-icon link opens the service's documentation (`docs_url`) when discovery provides one. That link is labelled with the IVOA standard's name (for example "IVOA SSA docs") when the documentation is an IVOA standard, and "<endpoint> docs" otherwise. When discovery lists exactly one API version for such a service, the endpoint shows that version's URL (typically the service's query endpoint) instead of the service's base URL; with no versions or several, it shows the base URL. The alerts service under Prompt Products now appears as "Alert retrieval" with a link to its technote. Curated services (TAP, SIA, SODA, DataLink, GMS, and HiPS) render as before.

  With Repertoire 2.x, which publishes no titles or documentation links, uncurated services still show their raw service name with no documentation link, and the alerts service is still labelled "Alerts". A service whose discovery title is empty or only whitespace is treated as untitled the same way, on both the `/api-aspect` page and the quotas page's rate limits.

- [#723](https://github.com/lsst-sqre/squareone/pull/723) [`ae1f445`](https://github.com/lsst-sqre/squareone/commit/ae1f445b71c81d2089d4e528927db6c5b2070016) Thanks [@jonathansick](https://github.com/jonathansick)! - On the `/api-aspect` page, each API endpoint now lists the Gafaelfawr scopes its service requires, taken from the service's Repertoire discovery `required_scopes`, as small scope pills under the endpoint URL. For example, TAP shows `read:tap`, and SIA, SODA, and HiPS show `read:image`. Next to the pills, a "Create a token with these scopes" link opens the token creation form at `/settings/tokens/new?scopes=<comma-separated scopes>` with those scopes already selected. An endpoint whose service declares no scopes, such as GMS, shows no pills and no link. The same is true of every endpoint under Repertoire 2.x, which doesn't publish `required_scopes`. For screen reader users, the token link and each endpoint's copy button now name the dataset as well as the endpoint, such as "Create a token with these scopes for Table Access Protocol (TAP) in Data Preview 1", so the same service listed under several datasets no longer produces identical link and button names.

  If a link to the token creation form requests a scope that the signed-in user can't grant, for example `read:image` for a user without image access, the form selects only the scopes the user can grant. A warning above the form names the scopes it left out, so creating the token no longer fails on a scope the form doesn't show.

  The token template URL offered after creating a token now pre-fills the scopes on the token creation form. The template URL used to repeat a `scope` parameter for each scope, which the form ignored. It now sends one comma-separated `scopes` parameter, as the `/api-aspect` links do. Template URLs copied before this change also work now, because the token creation form reads the older repeated `scope` parameters as well as `scopes` and combines them.

- [#723](https://github.com/lsst-sqre/squareone/pull/723) [`3c1cdef`](https://github.com/lsst-sqre/squareone/commit/3c1cdefaa66fd864c626cb30f98f6a1782daedd7) Thanks [@jonathansick](https://github.com/jonathansick)! - The header's Apps menu (enabled with `enableAppsMenu`) now builds its items from Repertoire service discovery instead of needing every entry listed in `appLinks`. It lists, in order:

  - Times Square (`/times-square/`), when the `times-square` application is enabled.
  - The Argo CD, Chronograf, Kafdrop, and WebDAV UI services from discovery that the signed-in user can access, labelled by their discovery titles. A service's discovery `required_scopes` decide access. Argo CD and Chronograf declare none, so they need `exec:admin` instead, so that these admin tools aren't advertised to every user. Kafdrop needs `exec:internal-tools` and WebDAV `write:files` when discovery declares no scopes for them. These items appear only once the user's scopes are known, so anonymous visitors don't see them.
  - The configured `appLinks`, which are now additive extras for apps that discovery does not describe. A link whose `href` repeats an earlier item is dropped. Relative hrefs are resolved against the site's origin (the `squareone` UI service URL from discovery, or else the resolved `baseUrl`) before comparing, and trailing slashes are ignored, so a configured `/argo-cd/` does not duplicate the discovered Argo CD entry.

  The menu is hidden when it has no items. Without service discovery (no `repertoireUrl`), the menu lists only the `appLinks`, as before.

- [#723](https://github.com/lsst-sqre/squareone/pull/723) [`8090b79`](https://github.com/lsst-sqre/squareone/commit/8090b79c78988cfd12b75c8744daf8fe0852229f) Thanks [@jonathansick](https://github.com/jonathansick)! - The `siteName`, `environmentName`, and `baseUrl` configuration keys are now optional, so they no longer need to be set for each Phalanx environment. When a key is omitted, Squareone resolves it at request time:

  - `siteName` defaults to the environment title from Repertoire service discovery (`environment.title`), then to `Rubin Science Platform`.
  - `environmentName` defaults to the Phalanx environment label from discovery (`environment.label`), then to `unknown`.
  - `baseUrl` defaults to the Squareone UI service URL from discovery (`services.ui.squareone.url`, without the trailing slash), then to the request origin derived from the `X-Forwarded-Proto`, `X-Forwarded-Host`, and `Host` headers.

  Explicitly configured values always take precedence. Discovery is fetched only when `repertoireUrl` is set and a key is omitted, and an unavailable Repertoire API is logged rather than failing the page. The resolved values are used for page titles, the injected Sentry configuration, the `/admin/sentry` configuration summary, and absolute URLs such as notification permalinks.

  The `coManageRegistryUrl` configuration key is deprecated. The app does not read it; the COmanage registry URL is available from service discovery as `services.ui.comanage`. The key is still accepted so existing configurations continue to validate.

- [#723](https://github.com/lsst-sqre/squareone/pull/723) [`e700e99`](https://github.com/lsst-sqre/squareone/commit/e700e9931c91cbbaefc87b9f088f17567208498f) Thanks [@jonathansick](https://github.com/jonathansick)! - The `/docs` page's MDX can now list the datasets from Repertoire service discovery with a new `<DatasetDocsCards>` component, instead of hand-written data preview cards. It renders one card per discovered dataset, with the newest release first and Prompt Products second. Each card shows the dataset's name (for example "Data Preview 1" for `dp1`, or the raw key for a dataset Squareone doesn't name), its discovery `description`, and a link to its discovery `docs_url`. A dataset without a `docs_url`, such as `prompt` on data-dev, gets a card with no link. Put the section heading on its own line between `<DatasetDocsCards>` and `</DatasetDocsCards>`, so that the heading is left out with the cards when `repertoireUrl` isn't set. If the Repertoire API is unavailable, the heading renders with a brief notice instead. Discovery is fetched for this page only when its content uses the component.

  The development `docs.mdx` now uses `<DatasetDocsCards>` in place of its four hardcoded data preview cards. In deployments, `/docs` content comes from each environment's `docs.mdx` in Phalanx, so an environment shows the discovery-driven cards once its Phalanx `docs.mdx` switches to `<DatasetDocsCards>`. Until then its hand-written cards keep rendering as before.

- [#766](https://github.com/lsst-sqre/squareone/pull/766) [`830c7f7`](https://github.com/lsst-sqre/squareone/commit/830c7f7b41541fe9de5526b5d6d2f0e6e72a55dc) Thanks [@jonathansick](https://github.com/jonathansick)! - Fenced code blocks in MDX content are now syntax highlighted. A block that names its language, such as ` ```python ` or ` ```json `, renders through the `CodeBlock` component from `@lsst-sqre/squared`, with a button that copies the code. This applies to every RSC-compiled MDX page (`/docs`, `/support`, `/api-aspect`, `/settings`, and the enrollment pages), including the MDX that Phalanx mounts for each environment. Highlighting happens in the browser, so the server-rendered page and browsers without the CSS Custom Highlight API show the code as plain monospace text. A fenced block without a language, and any other `<pre>`, renders as a plain preformatted block as before.

  The development `/api-aspect` content now includes a Python example of querying the TAP service with pyvo.

- [#723](https://github.com/lsst-sqre/squareone/pull/723) [`2db8021`](https://github.com/lsst-sqre/squareone/commit/2db80215bfca9a8df7787ed70e54076b12fbbb83) Thanks [@jonathansick](https://github.com/jonathansick)! - MDX content can now link to a user-facing service's URL from Repertoire service discovery with a new `<ServiceLink service="…">` component, instead of hardcoding each environment's host. For example, `<ServiceLink service="comanage" />` links to the COmanage account settings (`services.ui.comanage`), with the URL, minus its trailing slash, as the link text (such as `https://id-dev.lsst.cloud` on idfdev). Content inside the tag becomes the link text instead, as in `<ServiceLink service="comanage">account settings</ServiceLink>`, and `variant="cta"` renders the link as a call-to-action button, like `<CtaLink>`. The component is available to every MDX page (`/settings`, `/support`, `/docs`, `/api-aspect`, and the enrollment pages) and to the footer.

  When `repertoireUrl` isn't set, the Repertoire API is unavailable, or discovery doesn't list the service, no link renders and the page still renders: content inside the tag renders as plain text, while a self-closing tag or a `variant="cta"` link renders nothing. Discovery failures are logged and outages are reported to Sentry, and all the links on a page share one discovery request.

  The development `settings__index.mdx` now links to the discovered COmanage URL, replacing its `https://example.com/registry` placeholder. In deployments, `/settings` content comes from each environment's `settings__index.mdx` in Phalanx, which can switch its hardcoded COmanage links to `<ServiceLink service="comanage" />`.

- [#723](https://github.com/lsst-sqre/squareone/pull/723) [`cf18650`](https://github.com/lsst-sqre/squareone/commit/cf1865028ab879f1a68c07ebb8afaa92aa64568f) Thanks [@jonathansick](https://github.com/jonathansick)! - The rate limits on the `/settings/quotas` page are now labelled from Repertoire service discovery. Each Gafaelfawr API quota is matched to the quota label a service declares, so a row reads, for example, "Table access protocol (TAP) — TAP API calls: 100 requests" instead of "tap: 100 requests", with a link to the service's documentation when discovery provides one. The rows are sorted by these labels. Quotas whose label discovery flags as `internal` are hidden. When service discovery is configured, the page waits for it before showing the quotas, so the raw quota names don't flash up before the labelled, re-sorted rows.

  The page no longer hides quotas whose names start with `muster-`. Muster's quota label is hidden once discovery flags it as `internal`. Without service discovery, or in environments running Repertoire 2.x (which declares no quota labels), the raw quota names are shown, now including any `muster-` quotas.

- [#723](https://github.com/lsst-sqre/squareone/pull/723) [`06b4114`](https://github.com/lsst-sqre/squareone/commit/06b41145c11ba85e308a7dfa08dd1e69e1d5efe4) Thanks [@jonathansick](https://github.com/jonathansick)! - The header navigation and the homepage hero now hide the Portal and Notebooks entries from a signed-in user who lacks a Gafaelfawr scope that the service declares in Repertoire service discovery (`required_scopes`, added in Repertoire 3.0.0). For example, on data-dev a user without `exec:portal` no longer sees Portal, and a user without `exec:notebook` no longer sees Notebooks. Anonymous visitors, users whose login information is still loading, and environments whose discovery declares no required scopes see both entries as before. The existing loading behavior is unchanged: the navigation shows its entries while discovery loads, and the hero shows its cards once discovery has loaded.

- [#723](https://github.com/lsst-sqre/squareone/pull/723) [`c8cc763`](https://github.com/lsst-sqre/squareone/commit/c8cc763ed193483e7213271b7e8a7a25c80a55f4) Thanks [@jonathansick](https://github.com/jonathansick)! - Server-side Sentry now uses the same resolved `environmentName` as the browser, so server and browser events carry the same Sentry environment when `environmentName` is omitted from the configuration. The server resolves it once at startup from the configuration, then Repertoire service discovery (`environment.label`), then the `unknown` fallback. The startup discovery fetch waits at most 3 seconds; if Repertoire is unreachable or slow, the server logs a warning and starts with the fallback. The server no longer reads the `SQUAREONE_ENVIRONMENT_NAME` environment variable, and the startup log line now includes the resolved `sentryEnvironment`.

### Patch Changes

- [#702](https://github.com/lsst-sqre/squareone/pull/702) [`c88b72d`](https://github.com/lsst-sqre/squareone/commit/c88b72da868d3c7a91486f60026708fa0e27c6f3) Thanks [@jonathansick](https://github.com/jonathansick)! - Keep the dark-theme Storybook stories out of the autodocs pages. Each component's `Dark` story pins the theme global to dark, and in docs mode every story on the page shares one `<html data-theme>`, so the last story to mount flipped the whole docs page to dark even with the toolbar set to light. Those stories are now tagged `!autodocs`; they remain in the sidebar and in Chromatic.

- [#702](https://github.com/lsst-sqre/squareone/pull/702) [`c15e77b`](https://github.com/lsst-sqre/squareone/commit/c15e77b87af11bb9c0a2acaa72a6461eb4ae9e07) Thanks [@jonathansick](https://github.com/jonathansick)! - Update react-day-picker from 9 to 10 and date-fns from 3 to 4. The `DateTimePicker` calendar now passes react-day-picker's current `classNames` keys. Its previous keys used the pre-v9 names, which react-day-picker 9 had silently ignored, so the selected-day highlight, today marker, outside-month dimming, and disabled-day styling are applied again.

- [#723](https://github.com/lsst-sqre/squareone/pull/723) [`c5f9b5d`](https://github.com/lsst-sqre/squareone/commit/c5f9b5d7212da687a21e40b9f29744e7c3fea840) Thanks [@jonathansick](https://github.com/jonathansick)! - A signed-in user no longer sees "Log in", a missing Apps menu, or the wrong Portal and Notebooks entries after a full page load or a back/forward navigation of a route behind a Phalanx `GafaelfawrIngress`, such as `/times-square` and `/admin`. Gafaelfawr strips its own session cookie from requests crossing such an ingress, so the root layout's server-side auth prefetches got a 401 there and hydrated the user as anonymous, which the browser then kept. The prefetches now read the delegated internal token the ingress sends in `X-Auth-Request-Token` and present it to Gafaelfawr as a bearer token: user info is prefetched that way, the user's scopes are prefetched from the token's `token-info` (on plain-ingress routes they still come from the same login-info request as before), and login info, which is cookie-only, is left for the browser to fetch on those routes. This needs the ingress to request a delegated token (`config.delegate.internal.scopes`, covering every scope the UI gates on); an ingress that does not is logged as a warning once per process and falls back to the previous behaviour. The header nav, homepage hero, Apps menu, user menu's Admin link, and the admin section's gates and sidebar now read the user's scopes from a new app-level `useUserScopes` hook (`src/hooks/useUserScopes`, which attaches the Sentry reporter with `user-scopes` tags, and which the Biome `noRestrictedImports` rule requires over the package hook) instead of from login info. The development server's mocked Gafaelfawr accepts `gt-dev-delegated-token` as a bearer token on `/auth/api/v1/user-info` and a new `/auth/api/v1/token-info` mock, so the delegated path can be exercised locally by sending the ingress headers; see the development docs.

- [#723](https://github.com/lsst-sqre/squareone/pull/723) [`6dd1547`](https://github.com/lsst-sqre/squareone/commit/6dd1547fd0ef6cd04148d111764851baa96f6ce7) Thanks [@jonathansick](https://github.com/jonathansick)! - The development Repertoire discovery route (`/api/dev/repertoire/discovery`) now serves the Repertoire 3.0.0 discovery shape from the updated `mockDiscovery`, without changes to the route itself. The shape includes the environment metadata, service titles, docs URLs, required scopes, and quota labels, and the mock adds a `prompt` dataset.

- [#766](https://github.com/lsst-sqre/squareone/pull/766) [`40a8340`](https://github.com/lsst-sqre/squareone/commit/40a8340c279b2eb0c686b9673e75eb4e9f45896a) Thanks [@jonathansick](https://github.com/jonathansick)! - Fenced code blocks in the footer MDX (`footer.mdx`, which Phalanx mounts for each environment) are now syntax highlighted with a copy button, like those on the other MDX pages. Previously the footer's component registry missed the `CodeBlock` mapping, so a block such as ` ```bash ` in the footer rendered as a plain preformatted block.

- [#756](https://github.com/lsst-sqre/squareone/pull/756) [`7ac656a`](https://github.com/lsst-sqre/squareone/commit/7ac656a3b5bbf840c09edf4d0d17f56738776ee8) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump github/codeql-action from 4.37.9 to 4.38.2 in the actions group

- [#723](https://github.com/lsst-sqre/squareone/pull/723) [`8ef9aeb`](https://github.com/lsst-sqre/squareone/commit/8ef9aeb7ed11fcced2cbab71a70908453e8af88e) Thanks [@jonathansick](https://github.com/jonathansick)! - The root layout now prefetches the signed-in user's Gafaelfawr login info on the server, forwarding the request's session cookie, and hydrates it alongside service discovery. The header navigation, homepage hero, and Apps menu therefore know the user's scopes on their first render: Portal and Notebooks no longer appear briefly and then disappear for a user who lacks the required scope, and the Apps menu's scope-gated items (and the Apps menu itself, when those are all it lists) no longer pop in after the page loads. For an anonymous visitor the login info hydrates as empty, so what they see is unchanged. Because the hydrated login info is fresh, the browser also no longer requests it again on page load.

- [#723](https://github.com/lsst-sqre/squareone/pull/723) [`fdd145e`](https://github.com/lsst-sqre/squareone/commit/fdd145e13d8b73af41d7eec1def8b5de453b993f) Thanks [@jonathansick](https://github.com/jonathansick)! - The header no longer shows "Log in" to a signed-in user while the page loads. The root layout now also prefetches the user's Gafaelfawr user info on the server (forwarding the request's session cookie, as it does for login info) and hydrates it, so the server-rendered header already shows the user's menu with their username, and the first render in the browser keeps it. An anonymous visitor's user info hydrates as empty, so they see "Log in" from the start and never a menu. The log-in control no longer forces "Log in" until after the first client render, and the user menu now reads the username from the same hydrated user-info query instead of `useGafaelfawrUser`, so the browser makes no separate `/auth/api/v1/user-info` request on page load. As with login info, every part of the app that reads user info (the header, the sign-in gate on settings and admin pages, and the token, session, and quota settings pages) now goes through a new app-level `useUserInfo` hook in `src/hooks/useUserInfo`, which attaches the Sentry reporter and its `user-info` tags, and the Biome `noRestrictedImports` rule now also rejects importing `useUserInfo` from `@lsst-sqre/gafaelfawr-client` directly in app code. Pages behind the sign-in gate now render their content on the server for a signed-in user rather than a loading placeholder.

- [#723](https://github.com/lsst-sqre/squareone/pull/723) [`b5239e0`](https://github.com/lsst-sqre/squareone/commit/b5239e0be6ed6eb4b2e65176bdbfd198df52d92e) Thanks [@jonathansick](https://github.com/jonathansick)! - Every part of the app that reads the signed-in user's Gafaelfawr login info (the header navigation, homepage hero, Apps menu, user menu, admin pages, notifications, and token and session settings pages) now reports login-info failures to Sentry. Previously only the user menu attached the Sentry reporter, but the login-info query is shared, so the fetches driven by the other components (including the initial fetch on most pages) could fail without a Sentry event. A new app-level `useLoginInfo` hook in `src/hooks/useLoginInfo` attaches the reporter and its `login-info` tags for every caller, and a Biome `noRestrictedImports` rule rejects importing `useLoginInfo` from `@lsst-sqre/gafaelfawr-client` directly in app code.

- [#702](https://github.com/lsst-sqre/squareone/pull/702) [`a89320e`](https://github.com/lsst-sqre/squareone/commit/a89320e0e832aa5da79657d99896f46f120d88bf) Thanks [@jonathansick](https://github.com/jonathansick)! - Update lucide-react from 0.563 to 1.43 and @fontsource/source-sans-pro from 4 to 5. Every icon in use still exists under the same name, and the font package keeps the same `400.css`, `400-italic.css`, and `700.css` entry points and the same `Source Sans Pro` family name.

- [#692](https://github.com/lsst-sqre/squareone/pull/692) [`a779bf7`](https://github.com/lsst-sqre/squareone/commit/a779bf74a4b0900c2da31cb5a0bb553ff0392915) Thanks [@jonathansick](https://github.com/jonathansick)! - Update the Node.js runtime from 22 to the 24 LTS line (24.21.0). The Docker image, GitHub Actions workflows (via `.nvmrc`), the devcontainer, the `engines` field, and `@types/node` all move together.

- [#694](https://github.com/lsst-sqre/squareone/pull/694) [`b87b23d`](https://github.com/lsst-sqre/squareone/commit/b87b23d78db99af7ffb97fa57636438f572782ee) Thanks [@jonathansick](https://github.com/jonathansick)! - Update the pinned package manager from pnpm 11.21.0 to pnpm 12.3.4 in `packageManager`, the `engines` range, and the Docker image's corepack setup. The Docker base stage now runs pnpm once after preparing it so that pnpm 12's native binary is cached for the network-restricted runtime stage.

- [#701](https://github.com/lsst-sqre/squareone/pull/701) [`23b2abe`](https://github.com/lsst-sqre/squareone/commit/23b2abe9815290e594693793f170285955ea84a1) Thanks [@jonathansick](https://github.com/jonathansick)! - Update remark from 14 to 15, remark-gfm from 3 to 4, and remark-html from 15 to 16. The Markdown-to-HTML pipelines behind broadcast banners, notification summaries, and the compose preview are unchanged in behavior, and `remark-html` still sanitizes by default. The bump moves these packages onto unified 11, the same core `next-mdx-remote` and `@mdx-js/mdx` already use, so the dependency tree no longer carries a second copy of the unified and micromark stack.

- [#723](https://github.com/lsst-sqre/squareone/pull/723) [`a2fe635`](https://github.com/lsst-sqre/squareone/commit/a2fe6355a34d9f2226e0e91c9c573dd73c6cdca5) Thanks [@jonathansick](https://github.com/jonathansick)! - When a `<ServiceLink service="…">` names a service that Repertoire service discovery doesn't list, such as a misspelled `service="comange"`, Squareone now logs the warning only once per server process for each service name, instead of on every page view. A misnamed service in `footer.mdx` no longer logs a warning on every page of the site for every request. The tag still renders its fallback on every page until the MDX is fixed.

- [#766](https://github.com/lsst-sqre/squareone/pull/766) [`58ef5fe`](https://github.com/lsst-sqre/squareone/commit/58ef5fe918a4313572f7df47c60fc0e70f3b823f) Thanks [@jonathansick](https://github.com/jonathansick)! - The app now loads `CodeBlock`'s syntax-highlighting colours from `@lsst-sqre/global-css/dist/syntax.css`, next to the base `dist/next.css` stylesheet, and `pnpm build` checks that they ship. After `next build`, `scripts/check-syntax-css.js` scans the emitted `.next/static/**/*.css` and fails the build with an explanation if no stylesheet contains a `::highlight(` rule. Turbopack logs a "Parsing CSS source code failed" warning for those rules and keeps them only through its error recovery, so without this check a change in that recovery would ship uncoloured code blocks with a green build. CI's build step and the Docker image build both run the check.

- [#723](https://github.com/lsst-sqre/squareone/pull/723) [`3d63410`](https://github.com/lsst-sqre/squareone/commit/3d6341020f83525ea09be9c34a1b10c6bb4f83ee) Thanks [@jonathansick](https://github.com/jonathansick)! - The production server no longer logs a `MaxListenersExceededWarning` for each request to the Sentry tunnel (`/monitoring`), which the browser sends on every page view. Next.js 16.3 registers more `close` listeners on responses that it rewrites to an external origin ([vercel/next.js#97757](https://github.com/vercel/next.js/issues/97757)); with Sentry's own listeners, a tunnel response reached Node's default limit of 10. Squareone now raises the limit to 20 for tunnel responses only, so the warning still fires on any other route. The listeners were always released when the response closed, so this removes noise rather than a leak. The workaround will be removed once Squareone runs a Next.js release with the upstream fix ([vercel/next.js#97818](https://github.com/vercel/next.js/pull/97818)).

  Node process warnings, such as a `MaxListenersExceededWarning` or a `DeprecationWarning`, now also reach Sentry Logs. The server logs each warning as a pino `warn` record with `warningName`, `warningCode`, the message, and the stack, which the existing pino bridge ships to Sentry Logs without creating a Sentry issue or alert. Node still prints the warning to stderr as before.

- [#696](https://github.com/lsst-sqre/squareone/pull/696) [`d1fe661`](https://github.com/lsst-sqre/squareone/commit/d1fe66182b24081cb33893c29e23d0c379c7481e) Thanks [@jonathansick](https://github.com/jonathansick)! - Update TypeScript from 5.9 to 6.0, the bridge release before the native TypeScript 7 compiler. The shared `base.json` preset now uses `moduleResolution: "bundler"` instead of the removed `node` (node10) mode, and squareone drops the deprecated `baseUrl` in favor of a relative `paths` entry. Both options stop working in TypeScript 7.

- [#695](https://github.com/lsst-sqre/squareone/pull/695) [`99d9b58`](https://github.com/lsst-sqre/squareone/commit/99d9b588e3f103d29f0d955c1a50333579efc3c3) Thanks [@jonathansick](https://github.com/jonathansick)! - Update the test and Storybook toolchain to Vite 8, which builds with Rolldown and Oxc instead of Rollup and esbuild. `@vitejs/plugin-react` moves to 6 (which requires Vite 8) and jsdom moves from 26 to 30, now declared explicitly by every package whose tests run in a jsdom environment. The squareone unit-test project sets its JSX runtime through Vite's `oxc` option instead of the deprecated `esbuild` option, and squared's Vite config is renamed to `vite.config.mts` so it loads under Vite's upcoming native config loader.
- Updated dependencies [[`98139ae`](https://github.com/lsst-sqre/squareone/commit/98139ae94c052bedf53c870357397680db998b9f), [`c88b72d`](https://github.com/lsst-sqre/squareone/commit/c88b72da868d3c7a91486f60026708fa0e27c6f3), [`c15e77b`](https://github.com/lsst-sqre/squareone/commit/c15e77b87af11bb9c0a2acaa72a6461eb4ae9e07), [`fdd145e`](https://github.com/lsst-sqre/squareone/commit/fdd145e13d8b73af41d7eec1def8b5de453b993f), [`a110918`](https://github.com/lsst-sqre/squareone/commit/a110918f9d865d13e4e875f86965a946f7ce1c51), [`8ef9aeb`](https://github.com/lsst-sqre/squareone/commit/8ef9aeb7ed11fcced2cbab71a70908453e8af88e), [`c5f9b5d`](https://github.com/lsst-sqre/squareone/commit/c5f9b5d7212da687a21e40b9f29744e7c3fea840), [`98139ae`](https://github.com/lsst-sqre/squareone/commit/98139ae94c052bedf53c870357397680db998b9f), [`a89320e`](https://github.com/lsst-sqre/squareone/commit/a89320e0e832aa5da79657d99896f46f120d88bf), [`c72b855`](https://github.com/lsst-sqre/squareone/commit/c72b85509bc8df3f121aab4b4ca2fcd6f5795ad7), [`e74c24f`](https://github.com/lsst-sqre/squareone/commit/e74c24f10db40c5f71dd812fa6f754c60c0f78f3), [`a779bf7`](https://github.com/lsst-sqre/squareone/commit/a779bf74a4b0900c2da31cb5a0bb553ff0392915), [`48ba8dc`](https://github.com/lsst-sqre/squareone/commit/48ba8dcd265353a3fee0be9e44514d7b84a3f6a1), [`6dd1547`](https://github.com/lsst-sqre/squareone/commit/6dd1547fd0ef6cd04148d111764851baa96f6ce7), [`c34f0ff`](https://github.com/lsst-sqre/squareone/commit/c34f0ffc78d90562564e8aff7c3a03d9996eb8f0), [`c1cd54d`](https://github.com/lsst-sqre/squareone/commit/c1cd54df79f4cdadcd65a42269bea3e7e9f54c80), [`d1fe661`](https://github.com/lsst-sqre/squareone/commit/d1fe66182b24081cb33893c29e23d0c379c7481e), [`99d9b58`](https://github.com/lsst-sqre/squareone/commit/99d9b588e3f103d29f0d955c1a50333579efc3c3), [`4589fc6`](https://github.com/lsst-sqre/squareone/commit/4589fc60c884b64837c4c53029dbdae503ce77ae)]:
  - @lsst-sqre/squared@0.18.0
  - @lsst-sqre/gafaelfawr-client@3.2.0
  - @lsst-sqre/global-css@0.3.0
  - @lsst-sqre/repertoire-client@0.5.0
  - @lsst-sqre/semaphore-client@0.7.0
  - @lsst-sqre/times-square-client@3.2.0
  - @lsst-sqre/api-client-core@0.3.0

## 0.39.2

### Patch Changes

- [#688](https://github.com/lsst-sqre/squareone/pull/688) [`0253e32`](https://github.com/lsst-sqre/squareone/commit/0253e321b0c2da340f136359cfeb429626f44c6b) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-a11y from 10.5.10 to 10.6.0

- [#688](https://github.com/lsst-sqre/squareone/pull/688) [`0253e32`](https://github.com/lsst-sqre/squareone/commit/0253e321b0c2da340f136359cfeb429626f44c6b) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-docs from 10.5.10 to 10.6.0

- [#688](https://github.com/lsst-sqre/squareone/pull/688) [`0253e32`](https://github.com/lsst-sqre/squareone/commit/0253e321b0c2da340f136359cfeb429626f44c6b) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-links from 10.5.10 to 10.6.0

- [#690](https://github.com/lsst-sqre/squareone/pull/690) [`9d2f4fc`](https://github.com/lsst-sqre/squareone/commit/9d2f4fc85b96ee2b2342c86f8db438d736ab97f6) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump next from 16.2.12 to 16.3.3

- [#689](https://github.com/lsst-sqre/squareone/pull/689) [`80cb611`](https://github.com/lsst-sqre/squareone/commit/80cb611cfb1eae63f4f83068410cb14b41030b04) Thanks [@jonathansick](https://github.com/jonathansick)! - On the OIDC client detail page, the client ID now sits in a read-only box that clips long IDs to the value column instead of wrapping, with the copy button pinned at its trailing edge. The box scrolls horizontally and carries the full ID in its tooltip.

- [#689](https://github.com/lsst-sqre/squareone/pull/689) [`739e10b`](https://github.com/lsst-sqre/squareone/commit/739e10b97c0a3c35b9a441533602258996f98fc1) Thanks [@jonathansick](https://github.com/jonathansick)! - The `/admin/oidc-clients` listing now leads each row with the client's description, linked to its detail page, instead of the opaque client ID. The client ID is no longer shown in the listing (it remains on the detail page), and the return URI stays as the addendum beneath each row.

- [#690](https://github.com/lsst-sqre/squareone/pull/690) [`9d2f4fc`](https://github.com/lsst-sqre/squareone/commit/9d2f4fc85b96ee2b2342c86f8db438d736ab97f6) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump sharp from 0.34.5 to 0.35.4

- [#688](https://github.com/lsst-sqre/squareone/pull/688) [`0253e32`](https://github.com/lsst-sqre/squareone/commit/0253e321b0c2da340f136359cfeb429626f44c6b) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump webpack from 5.109.2 to 5.110.3

## 0.39.1

### Patch Changes

- [#686](https://github.com/lsst-sqre/squareone/pull/686) [`532852e`](https://github.com/lsst-sqre/squareone/commit/532852ed97a29f69270bade1627e20388d16c634) Thanks [@jonathansick](https://github.com/jonathansick)! - Migrate the release machinery to Changesets CLI v3 and changesets/action v2

  The `@changesets/cli` and `@changesets/changelog-github` devDependencies move to 3.0.2 and 1.0.1, and `.changeset/config.json` now points at the `@changesets/config@4.0.0` schema. The release workflow uses `changesets/action@v2`, which renames `publish`/`version` to `publish-script`/`version-script` and requires the Squareone CI app token on the new `github-token` input rather than the `GITHUB_TOKEN` environment variable.

  Release commits and tags are now pushed through the GitHub API, so they are signed with GitHub's GPG key and attributed to `squareone-ci[bot]` via the app token. The workflow no longer looks up the bot's user ID or configures a Git identity by hand, and the removed `setupGitUser` input is gone with it. Dependabot can once again propose major updates of `changesets/action`.

## 0.39.0

### Minor Changes

- [#678](https://github.com/lsst-sqre/squareone/pull/678) [`3d86df5`](https://github.com/lsst-sqre/squareone/commit/3d86df5da4117bbf41adbc2b53799abcffe70457) Thanks [@jonathansick](https://github.com/jonathansick)! - Gate the admin section and each admin page on the scopes configured in `adminPageScopes` instead of a hard-coded `exec:admin`. There is no longer a single "admin" scope: the header's "Admin" link and the section-wide `AdminRequired` gate admit anyone who can reach at least one admin page, and `exec:admin` opens the section only because the `sentry` page defaults to it. Deployments using Gafaelfawr's standard admin scopes see no change; an environment that points a page at a different scope now has that scope honored everywhere.

  Each admin page additionally gates on its own configured scopes, so visiting `/admin/service-tokens` without a scope that page lists renders an "Unauthorized" note naming the scopes that would have granted access, rather than a page whose every request answers 403. The notifications and service-token compose forms read the same configured scopes for their in-form gate.

- [#678](https://github.com/lsst-sqre/squareone/pull/678) [`8e6bd98`](https://github.com/lsst-sqre/squareone/commit/8e6bd988597b8c137d15788f7945d241982b035d) Thanks [@jonathansick](https://github.com/jonathansick)! - Add the `adminPageScopes` configuration key, mapping each admin page to the Gafaelfawr scopes that grant access to it (any-of semantics), and make the admin navigation follow it. Gafaelfawr's per-endpoint scopes are Helm-configurable per environment and are not discoverable at runtime, so the scope guarding each admin API is now configuration rather than a hard-coded constant. Deployments need no config change: the defaults (`notifications: admin:notifications`, `serviceTokens: admin:token`, `oidcClients: admin:oidc`, `sentry: exec:admin`) match Gafaelfawr's standard admin scopes, and a config may override only the pages it cares about. Page ids are fixed in code, so an unrecognized id fails schema validation at startup; configuring a page with an empty scope list hides it from everyone.

  The admin sidebar now lists only the pages the signed-in user holds a scope for, so nobody is offered a page that would answer 403, and `/admin` redirects client-side to the first page that user can actually see (someone holding only `admin:notifications` lands on `/admin/notifications`) — rendering a "No admin pages are available for your account" state when nothing is visible. Navigation order stays code-defined. See the new "Admin section access" page in the deployment guide.

- [#678](https://github.com/lsst-sqre/squareone/pull/678) [`36894f0`](https://github.com/lsst-sqre/squareone/commit/36894f0f7fb2bac4dd92cda97e174b36397ca23d) Thanks [@jonathansick](https://github.com/jonathansick)! - Add the OpenID Connect client API surface to `@lsst-sqre/gafaelfawr-client`: `OIDCClientSchema`, `OIDCClientWithSecretSchema`, and `OIDCClientUpdateSchema`; the `fetchOidcClients` / `fetchOidcClient` / `createOidcClient` / `updateOidcClient` / `deleteOidcClient` functions; `oidcClientsQueryOptions` and `oidcClientQueryOptions` with the `['gafaelfawr', 'oidc-clients', url]` and `['gafaelfawr', 'oidc-client', url, id]` keys; the matching create/update/delete mutation configs; and the `useOidcClients`, `useOidcClient`, `useCreateOidcClient`, `useUpdateOidcClient`, and `useDeleteOidcClient` hooks. All calls send session credentials, mutations carry `x-csrf-token`, and failures surface as `GafaelfawrError` with the HTTP status.

  Gafaelfawr overloads 404 on this API, so the collection endpoints raise a distinguishable `OidcNotConfiguredError` ("this environment has no OpenID Connect server") while a per-client 404 stays an ordinary "no such client". `useOidcClients` exposes that as `isNotConfigured`, and `useOidcClient` exposes `isNotFound`. Unlike the ambient auth queries, these queries reject rather than degrading to a fallback — the admin UI has to tell "not configured" from "you lack `admin:oidc`" from "the request failed" — while still routing report-worthy failures through the shared `classifyError` / `reportError` path, and they do not retry 4xx responses.

  The package's vendored `openapi.json` is refreshed from the Gafaelfawr spec, and `fetch-openapi` temporarily points at `data-dev.lsst.cloud` — the OIDC client API has not reached `data.lsst.cloud` yet, so the script must move back once the release lands.

  `formatValidationError` now renders a location-less error as its bare message instead of prefixing it with `unknown:`, which Gafaelfawr's `ErrorModel` produces for whole-request errors such as a 403.

  The squareone dev server gains mocks for the new endpoints — `/auth/api/v1/oidc-clients` and `/auth/api/v1/oidc-clients/:clientId` rewrites backed by an in-memory store seeded from the package's shared fixtures, with a generated `client_secret` on create — and the `/dev` panel now lists `admin:oidc`, on by default, so the whole create/read/update/delete cycle (and its 403, 404, and 422 paths) is exercisable without a live Gafaelfawr.

- [#678](https://github.com/lsst-sqre/squareone/pull/678) [`6d59867`](https://github.com/lsst-sqre/squareone/commit/6d5986711236307fde59d3c3874895f937caef51) Thanks [@jonathansick](https://github.com/jonathansick)! - Add the `/admin/oidc-clients/new` page for registering an OpenID Connect client with this environment's Gafaelfawr. The form asks for a return URI (required, and validated client-side as an absolute URL, since a redirect target without a scheme is meaningless outside the browser that typed it), a description (required), and optional notes. Like the listing, the page is gated on the scopes configured for the `oidcClients` page id, and the form is additionally disabled — with an explanatory note — for anyone whose scopes would make every submit a 403.

  On success the form is replaced by a one-shot view showing the new `client_id` and `client_secret`, each with a copy button, warning that the secret cannot be shown again. Gafaelfawr returns the secret only with the 201 and has no endpoint to rotate it, so the view replaces the form rather than floating over it as a dismissable modal: the only ways past it are the two links out of it, to the client's detail page or back to the listing. The secret lives in component state alone and is gone on reload.

  A failed submit renders inline without discarding the operator's input, so a 422 naming a field can be corrected in place; the message is Gafaelfawr's own, except for a 403 (which names the `admin:oidc` scope the API requires) and a 404 (which explains that this environment has no OpenID Connect server).

- [#678](https://github.com/lsst-sqre/squareone/pull/678) [`17085e6`](https://github.com/lsst-sqre/squareone/commit/17085e6b77124b07e5e279a00756c1e7d420912d) Thanks [@jonathansick](https://github.com/jonathansick)! - Add the `/admin/oidc-clients/[id]` detail page, completing the OpenID Connect client admin flow. The page shows the client's server-assigned metadata — `client_id` with a copy button, its URL, when it was created and last modified, and by whom — above the same form the creation page uses, now in edit mode, and a Delete button. Editing sends Gafaelfawr's PATCH, which replaces the client's whole updatable state rather than a diff, and confirms inline with refreshed metadata; emptying the notes field clears the notes rather than silently leaving them. Deleting asks for confirmation in a modal that spells out the stakes — a client secret can never be recovered, so a replacement is a different client every relying party must be reconfigured for — and returns to the listing, which no longer includes the client.

  The page never shows a client secret: Gafaelfawr discloses it only with the creation response and has no endpoint to rotate it.

  Load failures are distinguished the way the listing distinguishes them: an unknown id is a stale link, so it renders a not-found note with a way back rather than a retry that could never succeed; a 403 names the `admin:oidc` scope Gafaelfawr's API requires; anything else gets the message and a retry. Failed saves and deletes render inline — a save keeps the operator's input so a 422 naming a field can be corrected in place, and a failed delete is reported inside the confirmation modal so it can be retried or backed out of. Like the rest of the section, the page is gated on the scopes configured for the `oidcClients` page id.

- [#678](https://github.com/lsst-sqre/squareone/pull/678) [`0a2246a`](https://github.com/lsst-sqre/squareone/commit/0a2246af9828a5d837c90aeeca88c4d83d361879) Thanks [@jonathansick](https://github.com/jonathansick)! - Add the `/admin/oidc-clients` listing page, which lists the OpenID Connect clients registered with this environment's Gafaelfawr. Each client shows its `client_id` — the value an admin looks a row up by, linking to that client's detail page — alongside when it last changed, with its description and `return_uri` on a full-width row beneath, and a "New client" button leads to the creation flow. The page appears in the admin sidebar as "OIDC clients", after "Service tokens", for anyone holding the scopes configured for the `oidcClients` page id (`admin:oidc` by default).

  Gafaelfawr's failures on this API are not interchangeable, so the page distinguishes them. A 404 means the environment has no OpenID Connect server configured at all, which is a deployment fact rather than a fault: it renders as an informational note, with no retry that could never succeed. A 403 means Gafaelfawr disagrees with the `adminPageScopes` mapping that admitted the reader, so it names the `admin:oidc` scope the API itself requires. Anything else — a 5xx, a network failure — gets the message and a retry button.

- [#609](https://github.com/lsst-sqre/squareone/pull/609) [`0e36259`](https://github.com/lsst-sqre/squareone/commit/0e36259cdff58cb4590fe91ae83d0744596a3fff) Thanks [@jonathansick](https://github.com/jonathansick)! - Bridge server-side pino warn-and-above records to Sentry Logs (DM-55604). `sentry.server.config.js` now sets `enableLogs: true` and adds `Sentry.pinoIntegration()`, configured (via `src/lib/sentry/pinoLogsConfig.ts`) to ship pino records to Sentry **Logs** only — the issue-creating `error.levels` channel is left empty, so server-side `logger.warn`/`logger.error`/`logger.fatal` records become searchable, trace-linked structured logs without creating Sentry issues or firing Slack alerts. The explicit `reportError` path remains the sole alerting channel, so there is no double-capture. A new `/admin/sentry/emit-log` route handler emits a warn+error record, and an "Emit server log" button on the `/admin/sentry` page POSTs to it, so the transport can be verified in a real server build. That route handler, like every future one under `/admin`, does no in-app authorization — it relies on the Gafaelfawr ingress that fronts the prefix — so it now refuses (403) any request that reached the pod without passing through that ingress.

### Patch Changes

- [#650](https://github.com/lsst-sqre/squareone/pull/650) [`ad306d6`](https://github.com/lsst-sqre/squareone/commit/ad306d63331d4912abc5b08b4df71cec8cd53324) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @biomejs/biome from 2.3.14 to 2.5.11

- [#681](https://github.com/lsst-sqre/squareone/pull/681) [`181a17f`](https://github.com/lsst-sqre/squareone/commit/181a17fc9f8c386831540f9a209b076d994990aa) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @faker-js/faker from 9.9.0 to 10.5.0

- [#683](https://github.com/lsst-sqre/squareone/pull/683) [`0bfb3b5`](https://github.com/lsst-sqre/squareone/commit/0bfb3b556fb5267e89380b3ebcb8475531a48209) Thanks [@jonathansick](https://github.com/jonathansick)! - Bump @turbo/gen from 2.10.8 to 2.10.12

- [#650](https://github.com/lsst-sqre/squareone/pull/650) [`ad306d6`](https://github.com/lsst-sqre/squareone/commit/ad306d63331d4912abc5b08b4df71cec8cd53324) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @types/node from 22.19.11 to 22.20.1

- [#609](https://github.com/lsst-sqre/squareone/pull/609) [`e3fabb8`](https://github.com/lsst-sqre/squareone/commit/e3fabb83ddd8dadca074eab4c72c43822343750e) Thanks [@jonathansick](https://github.com/jonathansick)! - Reorder the admin sidebar navigation so User notifications comes first and Sentry last (User notifications, Service tokens, Sentry). Because the `/admin` index redirects to the first navigation item, `/admin` now lands on `/admin/notifications` instead of `/admin/sentry`.

- [#678](https://github.com/lsst-sqre/squareone/pull/678) [`3a5e800`](https://github.com/lsst-sqre/squareone/commit/3a5e80046431ab3b4f75b41a11c94ef3da538701) Thanks [@jonathansick](https://github.com/jonathansick)! - DataTable columns can now opt into right alignment via the column def's `meta: { align: 'right' }`, which right-aligns both the header (including its sort button's label and indicator) and the column's body cells. Useful for numeric or timestamp columns whose values compare down the column. The OIDC clients admin table uses it to anchor its "Last modified" column to the table's trailing edge.

- [#650](https://github.com/lsst-sqre/squareone/pull/650) [`ad306d6`](https://github.com/lsst-sqre/squareone/commit/ad306d63331d4912abc5b08b4df71cec8cd53324) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump dotenv from 17.2.4 to 17.4.2

- [#650](https://github.com/lsst-sqre/squareone/pull/650) [`ad306d6`](https://github.com/lsst-sqre/squareone/commit/ad306d63331d4912abc5b08b4df71cec8cd53324) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump eslint from 9.39.2 to 9.39.5

- [#648](https://github.com/lsst-sqre/squareone/pull/648) [`1459c7d`](https://github.com/lsst-sqre/squareone/commit/1459c7d7234768a5d60d9e41f8d78e4e49146b8f) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump github/codeql-action from 4.37.3 to 4.37.9

- [#650](https://github.com/lsst-sqre/squareone/pull/650) [`ad306d6`](https://github.com/lsst-sqre/squareone/commit/ad306d63331d4912abc5b08b4df71cec8cd53324) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump lightningcss-cli from 1.31.1 to 1.33.0

- [#650](https://github.com/lsst-sqre/squareone/pull/650) [`ad306d6`](https://github.com/lsst-sqre/squareone/commit/ad306d63331d4912abc5b08b4df71cec8cd53324) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump lightningcss from 1.31.1 to 1.33.0

- [#652](https://github.com/lsst-sqre/squareone/pull/652) [`b8bf53e`](https://github.com/lsst-sqre/squareone/commit/b8bf53ebda7646d85dc478f972ea6869321fb6ce) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump node from 22.21.1-alpine to 22.23.2-alpine in /apps/squareone in the docker group across 1 directory

- [#654](https://github.com/lsst-sqre/squareone/pull/654) [`dcd85d7`](https://github.com/lsst-sqre/squareone/commit/dcd85d76da07e53fb506f0e9260d389d3ae13ee1) Thanks [@jonathansick](https://github.com/jonathansick)! - Upgrade pnpm from 10.20.0 to 11.21.0. The squareone Docker image now builds under pnpm 11 with a rewritten lockfile, and the security overrides moved from package.json to pnpm-workspace.yaml (the only location pnpm 11 reads), which activates them for the first time.

- [#650](https://github.com/lsst-sqre/squareone/pull/650) [`ad306d6`](https://github.com/lsst-sqre/squareone/commit/ad306d63331d4912abc5b08b4df71cec8cd53324) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump turbo from 2.10.7 to 2.10.12

- [#650](https://github.com/lsst-sqre/squareone/pull/650) [`ad306d6`](https://github.com/lsst-sqre/squareone/commit/ad306d63331d4912abc5b08b4df71cec8cd53324) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump vite from 7.3.5 to 7.3.6

- [#684](https://github.com/lsst-sqre/squareone/pull/684) [`ee59171`](https://github.com/lsst-sqre/squareone/commit/ee5917184e563e092137a96e837f0c37b831805a) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump vitest from 4.1.10 to 4.1.11

- [#650](https://github.com/lsst-sqre/squareone/pull/650) [`ad306d6`](https://github.com/lsst-sqre/squareone/commit/ad306d63331d4912abc5b08b4df71cec8cd53324) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump webpack from 5.107.2 to 5.110.2

- Updated dependencies [[`2e4cbf4`](https://github.com/lsst-sqre/squareone/commit/2e4cbf45d16d32e36b5f37b473f711179c14bf41), [`3a5e800`](https://github.com/lsst-sqre/squareone/commit/3a5e80046431ab3b4f75b41a11c94ef3da538701), [`36894f0`](https://github.com/lsst-sqre/squareone/commit/36894f0f7fb2bac4dd92cda97e174b36397ca23d)]:
  - @lsst-sqre/squared@0.17.0
  - @lsst-sqre/gafaelfawr-client@3.1.0

## 0.38.0

### Minor Changes

- [#610](https://github.com/lsst-sqre/squareone/pull/610) [`7afe8bb`](https://github.com/lsst-sqre/squareone/commit/7afe8bb580572d5fd41841b2e52af29ceb1d4edf) Thanks [@jonathansick](https://github.com/jonathansick)! - Add Sentry capture and user-facing error states to the Times Square UI (DM-55604). `ExecStats` recompute is no longer fire-and-forget: it checks the response, shows a user-facing failure message, and reports the exception via `makeReportError`. `TimesSquareHtmlEventsProviderClient` now bounds its SSE reconnect attempts and enters a terminal-failure state (surfaced to the user) after the budget is exhausted, capturing the connection error once per subscription instead of retrying silently forever.

- [#610](https://github.com/lsst-sqre/squareone/pull/610) [`f11dc17`](https://github.com/lsst-sqre/squareone/commit/f11dc17cb61e4927ee0e0db9179656014ea39570) Thanks [@jonathansick](https://github.com/jonathansick)! - Add Sentry capture and a user-facing error state to the token pages (DM-55604). `TokenDetailsView` no longer silently closes the delete confirmation modal when a delete fails: it surfaces a user-facing error message (so the still-listed token does not look silently deleted) and reports the exception to Sentry via `makeReportError`, matching the sibling `AccessTokenItem`/`SessionTokenItem` `onDeleteError` capture pattern. `NewTokenPageClient` now reports the token-creation submit exception it previously only `console.error`ed; its existing user-facing `creationError` UX is unchanged.

- [#631](https://github.com/lsst-sqre/squareone/pull/631) [`10544bd`](https://github.com/lsst-sqre/squareone/commit/10544bd271fb72c7876a53c5d7f8f075005fcbcb) Thanks [@jonathansick](https://github.com/jonathansick)! - Adopt the Times Square `execution_error` contract in the Times Square UI (DM-55470). `TimesSquareHtmlEventsProvider` no longer carries its own SSE transport: the client provider subscribes through `@lsst-sqre/times-square-client`'s `subscribeToHtmlEvents` and builds its URL with `createHtmlEventsUrl`, so events are schema-validated by the package instead of being parsed inline. The bounded-reconnect budget (5 consecutive connection failures, 1 s linear backoff), the terminal `connectionFailed` alert, and the once-per-subscription Sentry capture (tagged `site: times-square-sse`) behave as before, now driven by the package's terminal `SseConnectionFailedError`. The events context gains an `executionError` field carrying the API's terminal failure object (`code`, `title`, `message`), `null` while execution is pending or has succeeded — including against Times Square deployments predating DM-55470, which omit the field.

  The page panel's execution summary no longer reports a failed run as a success. Because Times Square reports a failure as `execution_status: 'complete'` with a non-null `execution_error`, `ExecStats` had been rendering "Computed … in N seconds." for a notebook that never produced a result. It now reads the events context's `executionError` and, when it is non-null, renders a failure summary carrying the API's own `title` — the same verbatim-copy policy as the viewer's failure panel, with no Squareone-authored per-code wording — followed by when the run finished (dropped when the failed run carries no finish time) and no duration phrasing. The Recompute button remains, since it is the recovery path out of the failed state. When `executionError` is null, the summary is unchanged.

  The panel's Recompute action now issues its request through the package's shared re-run mutation (`useRerunPage`) instead of a raw `DELETE fetch`, so both re-run paths share one transport, credentialed request, and html-status cache invalidation. The failure message and the Sentry capture (tagged `site: times-square-recompute`) are unchanged, and the button is disabled while a re-run request is in flight.

  The notebook viewer no longer shows an endless "Loading…" for a notebook that failed to execute. When `useHtmlStatus` reports a terminal `execution_error`, `TimesSquareNotebookViewerClient` — which serves both the notebook viewer and the GitHub page-panel paths — renders a new `NotebookExecutionError` panel carrying the API's own `title` and `message`; Squareone authors no per-code guidance of its own, and `code` only selects the panel's icon and accent tone (with an unrecognized code from a newer Times Square falling back to a generic treatment). The panel's Re-run button soft-deletes the page instance through `useRerunPage`, targeting the page's `html_url` with the instance's notebook parameters and display settings; the mutation's invalidation drops the cached failure, so the viewer returns to its loading state, polling resumes, and a subsequent successful render displays the HTML. A failed re-run request surfaces an inline message and is captured in Sentry (tagged `site: times-square-rerun`). Against a Times Square deployment predating DM-55470, whose responses omit `execution_error`, the viewer behaves exactly as before.

  The development-mode Times Square mocks make that flow exercisable without a live Times Square. The magic `?a=` notebook parameter gains a failure case — `a=3` reports a terminal `timeout` `execution_error` (with `available: false` and `html_hash: null`) from both the `htmlstatus` route and the SSE `htmlevents` route, while `a=1` (success) and `a=2` (pending) keep their existing behavior — and the mock html route now answers `DELETE` with the spec's `DeleteHtmlResponse` instead of a 405, so the Re-run button works. A mocked re-run clears the instance's cached outcome for 15 seconds, so the viewer drops back to its loading state and resumes polling before the instance settles again. The mock page-metadata routes (`/v1/pages/:page`, `/v1/github/:path`, and the PR-preview variant) now return schema-valid `Page` payloads, which the schema-parsing client had been rejecting — leaving the dev notebook viewer stuck on "Loading…".

  Error and failure text now uses a color that actually exists. Several stylesheets — the new `ExecStats` failure/error summaries, the SSE connection alert, and the token detail page's delete-error and error panels — set their text color from `--rsd-color-red-900`, which the rubin-style-dictionary red scale does not define (it ends at 800), so the declaration was dropped and the text silently inherited the surrounding body color. They now use `--rsd-color-red-600` ("Dark red for solid backgrounds and text"), which pairs with the red-500 borders and red-100 backgrounds already in use and clears WCAG AA on both white and red-100.

### Patch Changes

- [#641](https://github.com/lsst-sqre/squareone/pull/641) [`2aa972f`](https://github.com/lsst-sqre/squareone/commit/2aa972f8be42649cfe0b09381c4a6450bc884f24) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @changesets/cli from 2.31.0 to 2.31.1

- [#639](https://github.com/lsst-sqre/squareone/pull/639) [`01d32e2`](https://github.com/lsst-sqre/squareone/commit/01d32e27b7ac313126aed3a8f53b5793de0692b8) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-a11y from 10.4.6 to 10.5.4

- [#639](https://github.com/lsst-sqre/squareone/pull/639) [`01d32e2`](https://github.com/lsst-sqre/squareone/commit/01d32e27b7ac313126aed3a8f53b5793de0692b8) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-docs from 10.4.6 to 10.5.4

- [#639](https://github.com/lsst-sqre/squareone/pull/639) [`01d32e2`](https://github.com/lsst-sqre/squareone/commit/01d32e27b7ac313126aed3a8f53b5793de0692b8) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-links from 10.4.6 to 10.5.4

- [#639](https://github.com/lsst-sqre/squareone/pull/639) [`01d32e2`](https://github.com/lsst-sqre/squareone/commit/01d32e27b7ac313126aed3a8f53b5793de0692b8) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-onboarding from 10.4.6 to 10.5.4

- [#639](https://github.com/lsst-sqre/squareone/pull/639) [`01d32e2`](https://github.com/lsst-sqre/squareone/commit/01d32e27b7ac313126aed3a8f53b5793de0692b8) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-themes from 10.4.6 to 10.5.4

- [#641](https://github.com/lsst-sqre/squareone/pull/641) [`2aa972f`](https://github.com/lsst-sqre/squareone/commit/2aa972f8be42649cfe0b09381c4a6450bc884f24) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @turbo/gen from 2.10.0 to 2.10.7

- [#637](https://github.com/lsst-sqre/squareone/pull/637) [`4727568`](https://github.com/lsst-sqre/squareone/commit/4727568aeae9280d2836a0eced07f103a0ef2441) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @types/react-dom from 19.2.3 to 19.2.4

- [#637](https://github.com/lsst-sqre/squareone/pull/637) [`4727568`](https://github.com/lsst-sqre/squareone/commit/4727568aeae9280d2836a0eced07f103a0ef2441) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @types/react from 19.2.17 to 19.2.18

- [#643](https://github.com/lsst-sqre/squareone/pull/643) [`bca87ff`](https://github.com/lsst-sqre/squareone/commit/bca87ff3292ca5fbc81ede66aa127a15c099607a) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump actions/setup-node from 6 to 7

- [#638](https://github.com/lsst-sqre/squareone/pull/638) [`207ca57`](https://github.com/lsst-sqre/squareone/commit/207ca57ee6cb9c7d2ace6155108e122b5d68e242) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump eslint-config-next from 16.2.9 to 16.2.12

- [#641](https://github.com/lsst-sqre/squareone/pull/641) [`2aa972f`](https://github.com/lsst-sqre/squareone/commit/2aa972f8be42649cfe0b09381c4a6450bc884f24) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump eslint-config-turbo from 2.10.0 to 2.10.7

- [#643](https://github.com/lsst-sqre/squareone/pull/643) [`bca87ff`](https://github.com/lsst-sqre/squareone/commit/bca87ff3292ca5fbc81ede66aa127a15c099607a) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump github/codeql-action from 4 to 4.37.3

- [#638](https://github.com/lsst-sqre/squareone/pull/638) [`207ca57`](https://github.com/lsst-sqre/squareone/commit/207ca57ee6cb9c7d2ace6155108e122b5d68e242) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump next from 16.2.11 to 16.2.12

- [#640](https://github.com/lsst-sqre/squareone/pull/640) [`bcaa17c`](https://github.com/lsst-sqre/squareone/commit/bcaa17ca2bf62cc6885d59e4340353a25cefe899) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump playwright from 1.61.1 to 1.62.0 in the playwright group

- [#637](https://github.com/lsst-sqre/squareone/pull/637) [`4727568`](https://github.com/lsst-sqre/squareone/commit/4727568aeae9280d2836a0eced07f103a0ef2441) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump react-dom from 19.2.7 to 19.2.8

- [#637](https://github.com/lsst-sqre/squareone/pull/637) [`4727568`](https://github.com/lsst-sqre/squareone/commit/4727568aeae9280d2836a0eced07f103a0ef2441) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump react from 19.2.7 to 19.2.8

- [#644](https://github.com/lsst-sqre/squareone/pull/644) [`d673082`](https://github.com/lsst-sqre/squareone/commit/d673082c48753a07ee5fa09793379c418001aeed) Thanks [@jonathansick](https://github.com/jonathansick)! - Resolve 12 open Dependabot security advisories in transitive dependencies

  Adds a root `pnpm.overrides` block pinning patched versions of
  `brace-expansion`, `js-yaml`, `postcss`, `immutable`, and `fast-uri`, and
  moves the vitest family to 4.1.10 within its existing `^4.1.0` range. All of
  these were transitive-only dependencies that Dependabot could not update on
  its own — five alerts reported `update_not_possible` and the rest never
  produced a pull request.

- [#631](https://github.com/lsst-sqre/squareone/pull/631) [`fc7dd2d`](https://github.com/lsst-sqre/squareone/commit/fc7dd2d621ea73b5591c25341a08ff599d113c26) Thanks [@jonathansick](https://github.com/jonathansick)! - Report the computation a Times Square Recompute button starts. Clicking Recompute in the page panel produced no visible response: the panel kept summarizing the previous run ("Computed … in N seconds.") on a page whose HTML is still the old rendering, because a recompute is only observable once the events stream reports the run the soft delete scheduled — several seconds later, after an event interval or two. `ExecStats` now reports the computation from the click onwards, while the soft-delete request is in flight and then until the stream describes a different execution than the one captured at request time (a queued or in-progress run, a new finish time, a new rendering, or a new failure). The status message is announced to assistive technology (`role="status"`). If the request fails, no computation is claimed: the summary and the Recompute button stay put alongside the existing failure message, which is unchanged, as is the Sentry capture tagged `site: times-square-recompute`.

  Re-establish the HTML-events subscription when a re-run is requested, so the run it schedules is actually reported. The transport aborts the stream once execution reaches a terminal state — a rendering or a failure — which is right while nothing more can happen to the page instance, but it left the events context frozen on the run being replaced: after a recompute no event ever arrived, so the panel sat on its requested state until the fallback fired and then reported the _previous_ run's timing. `TimesSquareHtmlEventsProviderClient` now watches the mutation cache for a successful re-run and resubscribes. Every re-run path goes through that one mutation, so neither the page panel's Recompute nor the viewer's failure-panel Re-run has to know the provider exists — the same division of labor as the html-status invalidation the mutation already performs.

  A recompute that the server never reports no longer strands the panel. The requested state falls back to the last reported execution after 30 seconds, so the Recompute button always comes back.

  Keep the panel's relative timestamps advancing. "Computed less than a minute ago" stayed that way for as long as the page was open: `formatDistanceToNow` is evaluated at render time, and since the events stream started closing on a terminal event (January 2025) nothing re-renders the panel afterwards — the stream's heartbeat had been doing it as a side effect. The panel now re-renders on its own 30 s tick, which also keeps a failed run's "Failed … ago" current.

  The dev mock's events stream now behaves like Times Square's: it emits on a fixed 1 s interval and holds the connection open until the client aborts, resolving the instance's state per event. It had sent a single event and closed, which ends the subscription for good — the transport only reconnects after an error — so an execution that changed state later was never reported, and the re-run flow could not be exercised in dev.

  Queued runs are reported instead of rendering nothing. The panel handled `execution_status: 'in_progress'` but fell through `'queued'` to an empty panel, so a run reported as queued — the state a fresh recompute passes through — briefly erased the panel's contents. Both statuses now share the in-progress message, so a recompute reads as one continuous computation. The button is no longer separately disabled while a request is in flight, since the in-progress message replaces it entirely.

- [#631](https://github.com/lsst-sqre/squareone/pull/631) [`1a9e547`](https://github.com/lsst-sqre/squareone/commit/1a9e54771fcac50fb906f69e9e92f891434c4d95) Thanks [@jonathansick](https://github.com/jonathansick)! - Accept the idle HTML-events payload from Times Square. `HtmlEventSchema` required a non-null `date_submitted` and `execution_status`, but Times Square's `HtmlEventsModel` declares both as nullable and the SSE stream emits an event on a fixed interval whether or not there is anything to report. A page instance with neither a Noteburst job nor a cached rendering therefore yields an event with `date_submitted`, `date_started`, `date_finished`, `execution_status`, `execution_duration`, and `html_hash` all null — only `html_url` is populated. Both fields are now `.nullable()`, matching the other execution fields.

  Against a healthy server this made `subscribeToHtmlEvents` drop the event and report an `SseInvalidEventError` as API contract drift. Consumers already typed `dateSubmitted` and `executionStatus` as nullable and render nothing for a null status, so no downstream behavior changes. The SSE payload is not described in Times Square's OpenAPI spec — the endpoint declares an untyped `text/event-stream` response — so this mismatch could not be caught by re-vendoring `openapi.json`.

  The dev mocks gain an idle state so the payload is reproducible without a live Times Square: `?a=4` (`IDLE_A_VALUE`) reports a page instance that has nothing to say yet, alongside the existing pending (`2`) and failing (`3`) magic values.

- [#641](https://github.com/lsst-sqre/squareone/pull/641) [`2aa972f`](https://github.com/lsst-sqre/squareone/commit/2aa972f8be42649cfe0b09381c4a6450bc884f24) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump turbo from 2.10.0 to 2.10.7

- Updated dependencies [[`9f5604b`](https://github.com/lsst-sqre/squareone/commit/9f5604b8a0caf825fbb11211a203ac25eb186335), [`b8947fe`](https://github.com/lsst-sqre/squareone/commit/b8947fed47273e1bb52d7716e656a8ecb9924917), [`4b89dca`](https://github.com/lsst-sqre/squareone/commit/4b89dca40072e19ef793ff2feac837564f726331), [`1a9e547`](https://github.com/lsst-sqre/squareone/commit/1a9e54771fcac50fb906f69e9e92f891434c4d95)]:
  - @lsst-sqre/repertoire-client@0.4.1
  - @lsst-sqre/times-square-client@3.1.0
  - @lsst-sqre/squared@0.16.1
  - @lsst-sqre/gafaelfawr-client@3.0.1

## 0.37.3

### Patch Changes

- [#615](https://github.com/lsst-sqre/squareone/pull/615) [`0f53b8a`](https://github.com/lsst-sqre/squareone/commit/0f53b8a52adb9cba95488ed396dca6fbd5286dc6) Thanks [@jonathansick](https://github.com/jonathansick)! - Update the homepage hero background image

  The homepage hero now uses [Rubin's first-light image of the Virgo cluster](https://rubin.canto.com/v/Resources/album/P2QMF?display=curatedView&viewIndex=2&gSortingForward=false&gOrderProp=createDate&referenceTo=&from=curatedView&column=image&id=32ejonfcf955v6luvhdvbd746c&origin=classic) (`first-light-virgo.jpg`, 3840×2160) in place of the previous construction-era photographs. The unused images (`Quint-DSC1187.jpg` and `lsst-stills-0014.jpg`) are removed, and `FullBleedBackgroundImageSection` now centers its background image (`background-position: center`) so the visible crop keeps the middle of the image at all viewport sizes.

- [#616](https://github.com/lsst-sqre/squareone/pull/616) [`0f437a6`](https://github.com/lsst-sqre/squareone/commit/0f437a62e02cd57b0b310e7df067da39e944cf34) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump js-yaml from 5.2.1 to 5.2.2 in the security-patch group across 1 directory

- [#615](https://github.com/lsst-sqre/squareone/pull/615) [`a7c1595`](https://github.com/lsst-sqre/squareone/commit/a7c159567fa545d956d222b2f6cc29731b9b3aaf) Thanks [@jonathansick](https://github.com/jonathansick)! - Retitle the `prompt` dataset to "Prompt Products" on the `/api-aspect` page, matching our canonical terminology. The development `docs.mdx` content is also synced with the new idfprod production content (DP2, Prompt Products, DP1, and DP0 data cards plus an `lsst.images` software card).

## 0.37.2

### Patch Changes

- [#613](https://github.com/lsst-sqre/squareone/pull/613) [`2eb705b`](https://github.com/lsst-sqre/squareone/commit/2eb705bc8823aeece35b9aac79e7e7d338394a4a) Thanks [@jonathansick](https://github.com/jonathansick)! - Add a curated label for the `alerts` service ("Alerts") on the API Aspect page, replacing the raw `alerts` service name in dataset endpoint listings.

- [#613](https://github.com/lsst-sqre/squareone/pull/613) [`17429e8`](https://github.com/lsst-sqre/squareone/commit/17429e8bd953fb90108732b405e9defc6764aa6e) Thanks [@jonathansick](https://github.com/jonathansick)! - Order dataset groups on the API Aspect page by release recency instead of Repertoire's discovery order. Full data releases (`dr1`, `dr2`, …) rank above data previews, releases sort newest-first within each family (DP2 > DP1 > DP0.3 > DP0.2), and the evergreen Prompt dataset is always pinned second. Unrecognized datasets append after the releases in discovery order.

- [#613](https://github.com/lsst-sqre/squareone/pull/613) [`150fba5`](https://github.com/lsst-sqre/squareone/commit/150fba52c6420bb2dc5d0dc566dc108d0caae741) Thanks [@jonathansick](https://github.com/jonathansick)! - Add a display name mapping for the `dp2` dataset ("Data Preview 2") on the API Aspect page, so DP2 endpoints are grouped under a friendly title when Repertoire begins advertising the dataset.

## 0.37.1

### Patch Changes

- [#611](https://github.com/lsst-sqre/squareone/pull/611) [`781b613`](https://github.com/lsst-sqre/squareone/commit/781b61310fa5ffa398ddb5a47417d112ce8da1ca) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump next from 16.2.10 to 16.2.11 in the security-patch group across 1 directory

## 0.37.0

### Minor Changes

- [#608](https://github.com/lsst-sqre/squareone/pull/608) [`04c597b`](https://github.com/lsst-sqre/squareone/commit/04c597b4e2d425dc1667d922eb96e4368083fa81) Thanks [@jonathansick](https://github.com/jonathansick)! - Report handled-but-critical broadcast errors to Sentry (DM-55604). The semaphore-client broadcasts `queryFn` now runs through the shared `reportingQueryFn` from `@lsst-sqre/api-client-core`: it still degrades gracefully to an empty broadcasts list on any failure, but report-worthy failures (a `ZodError` from API contract drift — the DM-55599 scenario — a 5xx, or a server-side network error) now invoke an injectable `reportError` hook, while expected auth failures (401/403) stay quiet. The squareone app supplies that hook via a new `makeReportError` in `src/lib/sentry/`, which calls `Sentry.captureException` with site/package context tags and is guarded by an in-memory dedupe window (once per session client-side, once per ~15-minute window server-side) so 60 s polling cannot flood Sentry during an outage. It is wired at both broadcast call sites: the `layout.tsx` RSC prefetch and the client-side `BroadcastBannerStack`. `@lsst-sqre/semaphore-client` now re-exports the `Logger` type from `@lsst-sqre/api-client-core` so existing imports keep compiling.

- [#608](https://github.com/lsst-sqre/squareone/pull/608) [`9c50664`](https://github.com/lsst-sqre/squareone/commit/9c50664c7a78ed2f42b8a00accaa4437617c7883) Thanks [@jonathansick](https://github.com/jonathansick)! - Report handled-but-critical service-discovery errors to Sentry (DM-55604). The repertoire-client discovery `queryFn` now runs through the shared `reportingQueryFn` from `@lsst-sqre/api-client-core`: it still degrades gracefully to an empty discovery result on any failure, but report-worthy failures (a `ZodError` from API contract drift, a 5xx, or a server-side network error) now invoke an injectable `reportError` hook, while expected auth failures (401/403) stay quiet. `discoveryQueryOptions` gains `reportError` / `context` / `isServer` config keys (mirroring `broadcastsQueryOptions`), and `@lsst-sqre/repertoire-client` re-exports the `Logger` type from `@lsst-sqre/api-client-core` so existing imports keep compiling.

  The squareone app's `layout.tsx` RSC prefetch now wires `makeReportError({ isServer: true })` into the discovery prefetch, and its broadcasts-prefetch `catch` no longer silently pino-logs discovery-URL-resolution failures: a new `reportPrefetchError` helper classifies the caught error and reports the report-worthy ones (including server-side network failures) to Sentry so a silent prefetch outage surfaces rather than staying hidden in the server logs.

- [#608](https://github.com/lsst-sqre/squareone/pull/608) [`58e6dbb`](https://github.com/lsst-sqre/squareone/commit/58e6dbbc5a43748b087839e0fec8977ddb09af53) Thanks [@jonathansick](https://github.com/jonathansick)! - Report handled-but-critical auth query errors to Sentry (DM-55604). The gafaelfawr-client `userInfoQueryOptions` and `loginInfoQueryOptions` now run through the shared `reportingQueryFn` from `@lsst-sqre/api-client-core`: they still degrade gracefully (empty user info / null login info on any failure, so `isLoggedIn=false` and null-login-info behavior are unchanged), but report-worthy failures (a `ZodError` from API contract drift, a 5xx, or a server-side network error) now invoke an injectable `reportError` hook, while expected auth failures (401/403) stay quiet. This means an API outage is no longer indistinguishable from "not logged in", and a silently-null `csrfToken` from a non-auth failure becomes operator-visible. Both query options gain `reportError` / `context` / `isServer` config keys (mirroring `broadcastsQueryOptions` and `discoveryQueryOptions`), exposed through a new `AuthQueryConfig` type; `@lsst-sqre/gafaelfawr-client` now re-exports the `Logger` type from `@lsst-sqre/api-client-core` so existing imports keep compiling. The `useUserInfo` and `useLoginInfo` hooks accept an optional query config and forward it to the query options.

  The squareone app now injects a Sentry-backed `makeReportError` reporter at the header's `Login` (user-info) and `UserMenu` (login-info) components — the app-wide chokepoints for these queries — so report-worthy auth-query failures reach Sentry tagged with `site`/`package` context.

### Patch Changes

- [#595](https://github.com/lsst-sqre/squareone/pull/595) [`64abdbb`](https://github.com/lsst-sqre/squareone/commit/64abdbb9fe2982de940817ce5b9aba884cffde58) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump js-yaml from 5.0.0 to 5.2.1 in the security-patch group across 1 directory

- [#597](https://github.com/lsst-sqre/squareone/pull/597) [`3d29d31`](https://github.com/lsst-sqre/squareone/commit/3d29d3107d17a75d8f4fba5cce3a0c82ef520a6a) Thanks [@jonathansick](https://github.com/jonathansick)! - Fix broadcast parsing for broadcasts with a null body (DM-55599). The Semaphore API always includes the `body` field and sends `null` when a broadcast has no body content, but the zod `BroadcastSchema` only allowed the field to be omitted, so any broadcast with a null body failed parsing and no broadcasts were displayed. The schema now accepts a null (or omitted) body, and the broadcast banner omits the "Show more" disclosure button when there is no body to disclose. Also refreshed the Semaphore `openapi.json` to the current production schema (2.0.0).

- Updated dependencies [[`e41ac1f`](https://github.com/lsst-sqre/squareone/commit/e41ac1f152655e3241a44726dd79560d427ce967), [`04c597b`](https://github.com/lsst-sqre/squareone/commit/04c597b4e2d425dc1667d922eb96e4368083fa81), [`9c50664`](https://github.com/lsst-sqre/squareone/commit/9c50664c7a78ed2f42b8a00accaa4437617c7883), [`3ed93f1`](https://github.com/lsst-sqre/squareone/commit/3ed93f1cd46cb72de6da0db4099ceee8b404d24a), [`58e6dbb`](https://github.com/lsst-sqre/squareone/commit/58e6dbbc5a43748b087839e0fec8977ddb09af53), [`3d29d31`](https://github.com/lsst-sqre/squareone/commit/3d29d3107d17a75d8f4fba5cce3a0c82ef520a6a)]:
  - @lsst-sqre/api-client-core@0.2.0
  - @lsst-sqre/semaphore-client@0.6.0
  - @lsst-sqre/repertoire-client@0.4.0
  - @lsst-sqre/times-square-client@3.0.0
  - @lsst-sqre/gafaelfawr-client@3.0.0

## 0.36.2

### Patch Changes

- [#591](https://github.com/lsst-sqre/squareone/pull/591) [`d9f0c97`](https://github.com/lsst-sqre/squareone/commit/d9f0c97a7901f6c81d3a26f4cb11d5f5498eb82c) Thanks [@jonathansick](https://github.com/jonathansick)! - Fix a layout break in the ~960–1056px viewport range where main content and the footer lost their horizontal gutter (content touched the screen edge) and the sidebar/Times Square layouts engaged their desktop columns before they fit. The app-shell containers cap their width at `60rem`, but because the app's `:root` font-size is `1.1rem` a `60rem` container renders at ~1056px, while CSS media queries measure `rem` against the browser's 16px default — so every paired `@media (min-width: 60rem)` fired ~96px too early (at 960px). The shared desktop breakpoint is now `66rem` (= 60rem × 1.1 ≈ 1056px) across MainContent, Footer, HomepageHero, BroadcastBanner, SidebarLayout, and its Sidebar/MobileMenuToggle, so the desktop layout only engages once the `60rem` container actually fits. Below that width the content keeps its `--size-screen-padding-min` gutter; above it the centered container's auto margins provide the gutter — eliminating the dead zone at every route.

- [#591](https://github.com/lsst-sqre/squareone/pull/591) [`510b691`](https://github.com/lsst-sqre/squareone/commit/510b691a17f17c805bc85a509791ac65ff1e679d) Thanks [@jonathansick](https://github.com/jonathansick)! - Add a skip link, a single root `<main>` landmark, and named navigation/complementary landmarks to the app shell. The root layout now renders a "Skip to main content" link as the first focusable element on every page, targeting one focusable `<main id="main-content">` that wraps the page content. Page and layout wrappers (MainContent, SidebarLayout, TimesSquareApp, the error boundary) no longer declare their own `<main>`, so there is exactly one main landmark per page — including sidebar routes, where SidebarLayout now renders an in-page "Skip sidebar navigation" link (targeting a focusable `#sidebar-page-content` container) so keyboard users can bypass the sidebar nav without a second `<main>` landmark, replacing the previous ineffective deep-tab-stop skip link. The header nav ("Main"), footer nav ("Footer"), sidebar nav (its title), Times Square notebook nav ("Notebooks"), and broadcast-banner `<aside>` landmarks are now labeled so axe's `region` and `landmark-unique` rules pass on `/`, `/settings/tokens`, and `/times-square`.

- [#591](https://github.com/lsst-sqre/squareone/pull/591) [`d99d72d`](https://github.com/lsst-sqre/squareone/commit/d99d72d2754224518dc3ddff5722ee4350e7175f) Thanks [@jonathansick](https://github.com/jonathansick)! - Announce broadcast banners to screen readers via persistent ARIA live regions. Because broadcasts arrive from a client-side fetch, `BroadcastBannerStack` now always renders two live-region containers — a polite `role="status"` region for info and notice banners and an assertive `role="alert"` region for outage banners — even while the fetch is pending, errored, or empty. The containers exist in the DOM before the fetch resolves, so banners inserted into them are reliably announced (a polite `role="status"` region only announces content changes when the region already exists). Empty containers add no visible space. Individual `BroadcastBanner` components no longer carry their own live-region role, avoiding nested/duplicate live regions, and each banner keeps its named complementary `<aside>` landmark. The landmark's accessible name is now a short plain-text label derived from the summary Markdown (stripping emphasis, links, and other inline syntax and truncating to a concise length) rather than the raw GitHub-flavored-Markdown source, so screen readers no longer announce literal asterisks, brackets, or URLs — or the entire banner body — as the landmark name.

- [#588](https://github.com/lsst-sqre/squareone/pull/588) [`9e1e074`](https://github.com/lsst-sqre/squareone/commit/9e1e07445a33058245ee4bba12ae5e7429c889f7) Thanks [@jonathansick](https://github.com/jonathansick)! - Add a development mock for the Gafaelfawr per-user tokens API so `/settings/tokens` and `/settings/tokens/new` render fully in `pnpm dev`. New dev-only route handlers under `/api/dev/gafaelfawr/v1/users/:username/tokens*` (rewritten from `/auth/api/v1/users/:username/tokens*`) back a persistent in-memory store that seeds each persona's tokens and supports list, detail, create, and revoke — so the token list, creation flow (success modal included), detail page, and delete flow are all exercisable without a live Gafaelfawr. The mock also mirrors real Gafaelfawr's behavior for error and cross-user paths: it restricts each persona to their own tokens (403 on mismatch) and validates create requests against `CreateTokenRequestSchema`, returning a Gafaelfawr-shaped 422 for a malformed or invalid body. Like the other dev mocks, these handlers use the `.dev.ts` extension and are excluded from production builds.

- [#591](https://github.com/lsst-sqre/squareone/pull/591) [`8d746b5`](https://github.com/lsst-sqre/squareone/commit/8d746b5e885aec55797d8c1a35417933c611b1f0) Thanks [@jonathansick](https://github.com/jonathansick)! - Keep the header user menu visible when the navigation collapses on mobile. The header nav is now a flex row of two `PrimaryNavigation` roots: the collapsible "Main" nav (hamburger toggle top-left below the `66rem` breakpoint) and a separate non-collapsing "User menu" nav (`collapsible={false}`) holding the `Login`/`UserMenu` at the top-right. Previously `Login` was the last item inside the single collapsible nav, so the user menu disappeared into the hamburger disclosure on narrow viewports. Desktop layout (nav items left, user menu far right) is unchanged.

- [#591](https://github.com/lsst-sqre/squareone/pull/591) [`a840c0e`](https://github.com/lsst-sqre/squareone/commit/a840c0ee4a6886984e6685a3df89fe07b194c2e7) Thanks [@jonathansick](https://github.com/jonathansick)! - Reflow the Times Square layout so no page scrolls horizontally at a 320px viewport (WCAG 1.4.10). The Times Square sidebar-and-content layout was a non-wrapping horizontal flex row, so its fixed-width (18rem) navigation sidebar sat beside the page content and forced horizontal scrolling on narrow viewports. It now stacks the sidebar above the content by default and only reintroduces the side-by-side row layout at the shared `66rem` collapse breakpoint used by SidebarLayout and PrimaryNavigation. Combined with the collapsed `PrimaryNavigation` header nav, every route (`/`, `/notifications`, `/settings/tokens`, `/times-square`, `/api-aspect`, `/support`, `/admin/notifications`) now reflows without horizontal scroll at 320px, and the header nav collapses to the accessible hamburger menu (labeled toggle, Escape closes, focus returns).

- Updated dependencies [[`7845ec3`](https://github.com/lsst-sqre/squareone/commit/7845ec3e1776ade3560b927d89daaa4dcd0ab6b4), [`2239560`](https://github.com/lsst-sqre/squareone/commit/22395604119b3b999ed9ec1f6631d5265bb03d58), [`381d90e`](https://github.com/lsst-sqre/squareone/commit/381d90e4a10dfe330ce64005aef798d48940891d), [`8d746b5`](https://github.com/lsst-sqre/squareone/commit/8d746b5e885aec55797d8c1a35417933c611b1f0)]:
  - @lsst-sqre/squared@0.16.0
  - @lsst-sqre/global-css@0.2.7

## 0.36.1

### Patch Changes

- [#586](https://github.com/lsst-sqre/squareone/pull/586) [`911eaf6`](https://github.com/lsst-sqre/squareone/commit/911eaf6b80c8a7987ab2f10cb54f73b6c361461f) Thanks [@jonathansick](https://github.com/jonathansick)! - Make the Times Square page-metadata fetch PR-aware so GitHub PR-preview pages load again.

  `useTimesSquarePage` now accepts optional `owner`, `repo`, and `commit` coordinates on its options object. When all three are provided it fetches the PR-preview endpoint (`/v1/github-pr/{owner}/{repo}/{commit}/{path}`); otherwise it keeps the existing merged-page behavior (`/v1/github/{displayPath}`). The new parameters are optional and additive, so existing callers are unaffected. The four Squareone Times Square components now forward these coordinates from `TimesSquareUrlParametersContext`, fixing the notebook viewer, parameter form, live execution status, and download/edit links on PR-preview pages.

- Updated dependencies [[`911eaf6`](https://github.com/lsst-sqre/squareone/commit/911eaf6b80c8a7987ab2f10cb54f73b6c361461f)]:
  - @lsst-sqre/times-square-client@2.2.0

## 0.36.0

### Minor Changes

- [#535](https://github.com/lsst-sqre/squareone/pull/535) [`3619e18`](https://github.com/lsst-sqre/squareone/commit/3619e18704ca8acb929b096738b40bc866caeb5f) Thanks [@jonathansick](https://github.com/jonathansick)! - Org, repo, and directory rows in the Times Square sidebar now show a kebab (⋯) button on hover and keyboard focus that opens a menu with a "Focus on this organization/repository/directory" action. The action links to the current page with `ts_nav_focus` set to that node's path, switching the sidebar to the rooted-subtree focus view; container rows inside a focused view offer the same menu to focus deeper. The menu is fully keyboard operable (the kebab stays in the tab order while visually hidden, and Escape closes the menu and restores focus). The PR-preview tree shows no kebab or focus UI.

- [#535](https://github.com/lsst-sqre/squareone/pull/535) [`aecae20`](https://github.com/lsst-sqre/squareone/commit/aecae204809dcce149a351f501681eabc21db5b5) Thanks [@jonathansick](https://github.com/jonathansick)! - The Times Square sidebar navigation tree is now collapsible: every org, repo, and directory row's chevron is a rotating disclosure button (WAI-ARIA disclosure pattern with `aria-expanded`/`aria-controls`), and a "Tree actions" kebab (⋯) menu in the tree header offers "Expand all" and "Collapse all" actions, each disabled when it would have no effect on the visible tree. Expansion state is owned by a new `useTreeExpansion` hook, keyed by node path and persisted in `sessionStorage` for the browser session, defaulting to all-expanded; the ancestor chain of the currently viewed notebook is always forced open (auto-reveal), even after collapse-all. Also fixes the current-page highlighting to use path-segment-aware matching so sibling paths sharing a string prefix (e.g. `weather` and `weather-archive`) are no longer both highlighted, and current page links now carry `aria-current="page"`.

- [#535](https://github.com/lsst-sqre/squareone/pull/535) [`9bfcffb`](https://github.com/lsst-sqre/squareone/commit/9bfcffb98bf59ec01f48f24e0d61a93773652a38) Thanks [@jonathansick](https://github.com/jonathansick)! - The Times Square sidebar now supports a linkable focus mode driven by a `ts_nav_focus=<node path>` query parameter. When set, the focused org, repo, or directory renders as the root of the tree beneath a breadcrumb of its ancestors: each ancestor crumb refocuses up to that node (the focused node's own tree row serves as the final crumb) and a clear (✕) control removes focus and restores the full tree. Sidebar page links propagate the parameter so focus survives navigating between notebooks, making focused URLs shareable and reproducible. A stale or invalid focus path resolves to the nearest existing ancestor in the tree (full tree if nothing matches). `ts_nav_focus` joins the reserved `ts_` namespace — it (and any other `ts_`-prefixed parameter) is excluded from notebook parameters. Focus mode applies to the main tree only; the PR-preview tree ignores the parameter.

### Patch Changes

- [#535](https://github.com/lsst-sqre/squareone/pull/535) [`1ae3d25`](https://github.com/lsst-sqre/squareone/commit/1ae3d25b10b242940e90b2db0ac81aabc0b22478) Thanks [@jonathansick](https://github.com/jonathansick)! - The Times Square sidebar navigation tree now shows a distinct Lucide icon for each node type: GitHub organizations (Building2), repositories (Book), directories (Folder), and notebook pages (FileText). Previously owner, repo, and directory rows rendered identically with only a chevron, and pages used a generic file icon.

- [#535](https://github.com/lsst-sqre/squareone/pull/535) [`0ebcf3b`](https://github.com/lsst-sqre/squareone/commit/0ebcf3b6925c5e1863be8f8b0c7d7f8406a84f16) Thanks [@jonathansick](https://github.com/jonathansick)! - Add `normalizeGitHubContents()`, a client-side normalization pass that recursively merges duplicate sibling `directory` nodes (concatenating their contents in order) in the GitHub contents tree. The pass is applied when parsing both the `/github` and `/github-pr/...` responses, keeping the sidebar correct against Times Square deployments that predate the server-side fix (lsst-sqre/times-square#140); it is idempotent against fixed servers. New mock fixtures (`mockGitHubContentsNested`, `mockGitHubContentsDuplicateDirectories`) cover multi-segment nested directories and the duplicate-directory bug shape, and the squareone dev API route for `/times-square/api/v1/github` now serves the buggy shape so the normalizer is exercised in development.

- Updated dependencies [[`0ebcf3b`](https://github.com/lsst-sqre/squareone/commit/0ebcf3b6925c5e1863be8f8b0c7d7f8406a84f16)]:
  - @lsst-sqre/times-square-client@2.1.0

## 0.35.1

### Patch Changes

- [#543](https://github.com/lsst-sqre/squareone/pull/543) [`0fdb6db`](https://github.com/lsst-sqre/squareone/commit/0fdb6db7db652fe4578026f6c1ce8cb44c29f819) Thanks [@jonathansick](https://github.com/jonathansick)! - Add three adaptive `--rsd-component-*` semantic theme tokens that re-map under dark mode (via `tokens.dark.css`), and repair three pre-existing dangling `--sqo-*` references.

  New tokens (authored as `themed: {light, dark}` YAML in `rubin-style-dictionary`, so they regenerate into both `tokens.css` and `tokens.dark.css`):

  - `--rsd-component-text-secondary-color` — muted/secondary text (light `gray-600`, dark `gray-300`).
  - `--rsd-component-divider-color` — borders and dividers (light `gray-200`, dark `gray-700`).
  - `--rsd-component-surface-secondary-background-color` — subtle surfaces such as hover/selected rows and the inline code chip (light `gray-100`, dark `gray-700`).

  Repoint the three dangling refs at the new secondary-text token so muted text renders adaptively in both themes instead of silently falling back to inherited body color: `--sqo-color-text-secondary` in `AdminRequired.module.css` and `AuthRequired.module.css`, and `--sqo-text-muted` in `app/error.tsx`. Dark-gray weights are the starting values; exact tuning is deferred to the dark-mode visual-QA step.

  Migrate the user-facing notification CSS modules (`UserNotifications/UserNotificationsTableView.module.css` and `UserNotifications/UserNotificationDetailView.module.css`) off fixed `--rsd-color-gray-*` scale tokens onto these adaptive tokens, so the `/notifications` list, expanded body, detail page, and empty/loading states are legible in dark mode.

  Migrate the admin notification CSS modules (`AdminNotifications/NotificationFilters.module.css`, `AdminNotifications/NotificationsTableView.module.css`, `NotificationDetailView/NotificationDetailView.module.css`, and `NotificationForm/NotificationForm.module.css`) off fixed `--rsd-color-gray-*` scale tokens (and remove the hardcoded hex fallbacks in `NotificationForm.module.css`) onto these adaptive tokens, so the `/admin/notifications` list, filter bar, detail page, and `/admin/notifications/new` compose form are legible in dark mode.

  Move the bespoke notification callouts onto the shared squared components so they self-theme in dark mode: the boxed error/not-found states in `NotificationDetailView` and `UserNotificationDetailView` now render via squared `Note` (`type="note"`); the inline load-failure states in both table views and the across-pages bulk-mark-read failure render via squared `ErrorMessage`; and the select-all-across-pages info banner renders via squared `Note` (`type="info"`). This removes the last fixed `--rsd-color-red-*`/`--rsd-color-blue-*` callout tokens (and their now-dead CSS) from the notification modules.

  Add a `validate-theme-tokens` guardrail (`packages/repo-scripts/src/validate-theme-tokens.js`, wired into the root `localci` script and CI) that fails when a fixed color-scale token (`color: var(--rsd-color-gray-*|red-*|…)`) or a hardcoded hex is used for text in the notification CSS modules, so the dark-mode migration can't silently rot. The Rubin brand-accent alias `--rsd-color-primary-*` and non-text `background-color` uses are intentionally not flagged; scope is limited to the notification modules.

  Add dark-mode Storybook story variants (a `Dark` story pinning `globals: { theme: 'dark' }` via the existing `withThemeByDataAttribute` toolbar) for the key notification components — the user and admin table views, both detail views, the compose form, and a new `NotificationFilters` story for the filter bar — so the migration is visually verifiable in both themes and can't silently rot.

- [#543](https://github.com/lsst-sqre/squareone/pull/543) [`e4806d0`](https://github.com/lsst-sqre/squareone/commit/e4806d043b98e9447c836bf5b3400c0246de78df) Thanks [@jonathansick](https://github.com/jonathansick)! - Extend the `validate-theme-tokens` dark-mode guardrail to also scan the squareone App Router pages, and fix the one component it surfaces.

  The scanner now recursively scans `apps/squareone/src/app/**/*.module.css` in addition to the two existing `**/components/**` roots (`apps/squareone/src/components` and `packages/squared/src/components`), applying the exact same principled detection rule and exemptions: a text `color:` set to a fixed dark neutral gray-scale token (`--rsd-color-gray-400` … `gray-900`) or a dark hardcoded hex is a violation, while inverted text on a colored/dark background, text a `[data-theme="dark"]` override re-declares, semantic status hues, light gray weights, and the Rubin brand-accent `--rsd-color-primary-*` alias are exempt (DM-55433).

  Broadening the scan surfaces exactly one un-migrated module, `apps/squareone/src/app/dev/DevAuthPanel.module.css` (the dev-only auth panel), which is migrated off the fixed `--rsd-color-gray-*` scale onto the adaptive `--rsd-component-*` semantic tokens that re-map under `data-theme="dark"`, matching the mapping convention this branch established across the notification modules and the shared `DataTable`/`KeyValueList`:

  - muted/secondary text (`.muted`, `.scopeDescription`, from `gray-600`) → `--rsd-component-text-secondary-color`
  - the "Custom" chip (`.customChip`): its dark-on-light-gray foreground AND fixed light background are migrated together (`gray-600` → `--rsd-component-text-secondary-color`, `gray-100` → `--rsd-component-surface-secondary-background-color`) so the chip surface also adapts
  - borders (`.personaButton`, `.input`, from `gray-300`) → `--rsd-component-divider-color`
  - the semantic "Applied ✓" green (`.applied`) keeps its `--rsd-color-green-600` hue but drops its fixed dark-hex fallback so it no longer trips the hardcoded-hex check

  The guardrail baseline remains empty (`{}`) — DevAuthPanel is fixed so it is genuinely clean, not baselined — so the broadened scan passes with 0 known / 0 new violations. Remains wired into the root `localci` script and the CI workflow.

- [#543](https://github.com/lsst-sqre/squareone/pull/543) [`099b388`](https://github.com/lsst-sqre/squareone/commit/099b3886087efe69efac5630ba360b982f27576c) Thanks [@jonathansick](https://github.com/jonathansick)! - Use the `warning` variant of the shared squared `Note` for the notification error/not-found callouts. The admin `NotificationDetailView` and user `UserNotificationDetailView` error/not-found states previously rendered with `type="note"`, which printed the literal badge "Note" above genuine error messages like "Notification not found" / "Error loading notification". They now use `type="warning"`, so the badge reads "Warning" (orange) — an appropriate label and color for a recoverable error/not-found state.

- [#549](https://github.com/lsst-sqre/squareone/pull/549) [`ac50113`](https://github.com/lsst-sqre/squareone/commit/ac50113ab660d71a6c9184b374c056ee3e573de4) Thanks [@jonathansick](https://github.com/jonathansick)! - Surface "Mark as unread" in the `/notifications` inbox, mirroring the existing mark-read affordances (DM-55450). Read rows now offer a per-row "Mark as unread" menu item (the mirror of "Mark as read" on unread rows), and the selection "Actions" dropdown gains a "Mark as unread" item that marks the read members of the loaded selection unread. Both route through the new `useMarkNotificationsUnread` mutation so the list and the header unread badge update without a manual refresh.

- [#543](https://github.com/lsst-sqre/squareone/pull/543) [`1fadc3d`](https://github.com/lsst-sqre/squareone/commit/1fadc3daa55c1cffdff964a2179a711688ee411b) Thanks [@jonathansick](https://github.com/jonathansick)! - Fix the dark-mode appearance of the app-local `SentryConfigInfo` component (the `/admin/sentry` config list) by migrating the `.label` (`<dt>`) text color in `SentryConfigInfo.module.css` off the fixed `--rsd-color-gray-500` scale token (identical in both themes) onto the adaptive `--rsd-component-text-secondary-color` semantic token that re-maps under `data-theme="dark"`.

  The "Status", "Environment", sample-rate, and "Base URL" labels previously rendered near-invisible `--rsd-color-gray-500` on the dark background. They now use `--rsd-component-text-secondary-color` (muted but legible in both themes), matching the mapping convention this branch established across the notification modules and the shared `DataTable`/`KeyValueList`. Adds a `Dark` Storybook story variant so the fix is visually verifiable in both themes and can't silently rot.

- [#543](https://github.com/lsst-sqre/squareone/pull/543) [`c0050fc`](https://github.com/lsst-sqre/squareone/commit/c0050fcb5bd0fb6dcfce5975f7e95fbadfd802aa) Thanks [@jonathansick](https://github.com/jonathansick)! - Fix the dark-mode appearance of the squareone token-management and sidebar views by migrating their fixed `--rsd-color-gray-*` scale colors (and two hardcoded hex grays), which are identical in both themes, onto the adaptive `--rsd-component-*` semantic tokens that re-map under `data-theme="dark"` (DM-55433).

  The muted/label/secondary text in these ten CSS modules previously rendered near-invisible fixed dark grays on the (adaptive) dark background. Each flagged text `color:` now uses `--rsd-component-text-secondary-color` — muted but legible in both themes — matching the mapping convention this branch established across the notification modules, the shared `DataTable`/`KeyValueList`, and the squared form primitives and `DateTimePicker`:

  - `AccessTokensView` `.loading`, `SessionTokensView` `.loading`, `ApiEndpoints` `.notice`, `ServiceTokenForm` `.advancedHint` (a hardcoded `#4b5563`), and `SidebarNavSection` `.label` (a hardcoded `#6b7280`).
  - `TokenDetailsView` `.metadataLabel`; and the dark-text-on-fixed-light `.tokenKey` chip is migrated foreground **and** background together (`--rsd-component-text-color` on `--rsd-component-surface-secondary-background-color`) so the code chip adapts instead of staying a fixed light pill.
  - `TokenHistoryDetails` `.label`, `.oldValue`, and `.changesHeading`; `TokenHistoryFilters` `.filterLabel`; `TokenHistorySummary` `.time`, `.actor`, and the neutral `.summary.expire .icon` (the create/edit/revoke status hues stay semantic); and `TokenHistoryView` `.loadingState`/`.errorState`/`.emptyState`, `.errorMessage`, and `.totalCount`.

  The semantic status hues (`--rsd-color-red-*` errors, the create/edit/revoke action-icon colors) and the Rubin brand-accent `--rsd-color-primary-*` borders are left untouched.

  This is the final batch of the migration: it empties the `validate-theme-tokens` baseline (`packages/repo-scripts/src/validate-theme-tokens.baseline.json` is now `{}`), so the guardrail is fully enforcing — every scanned squared + squareone CSS module is on adaptive tokens, and any new fixed dark-color text declaration fails CI. Adds `Dark` Storybook story variants (pinning `globals: { theme: 'dark' }` via the existing `withThemeByDataAttribute` toolbar) to `TokenHistoryDetails`, `TokenHistoryView` (list and error states), `TokenHistoryFilters`, and `TokenDetailsView` so the migrated muted label/timestamp text is visually verifiable in dark mode and can't silently rot.

- Updated dependencies [[`0fdb6db`](https://github.com/lsst-sqre/squareone/commit/0fdb6db7db652fe4578026f6c1ce8cb44c29f819), [`8d095b5`](https://github.com/lsst-sqre/squareone/commit/8d095b58aea053bd9ecfb5948d5c6b6b93e9a7e6), [`b90d533`](https://github.com/lsst-sqre/squareone/commit/b90d5334e74bbcb04d448a8f1d3db0ae2e150af2), [`d7054ab`](https://github.com/lsst-sqre/squareone/commit/d7054ab8cc9de2056565ef29a7abcaa7510d6dfa), [`c3d2bbe`](https://github.com/lsst-sqre/squareone/commit/c3d2bbed184b2ba0d998137281a31fae2a42f3ff), [`1fadc3d`](https://github.com/lsst-sqre/squareone/commit/1fadc3daa55c1cffdff964a2179a711688ee411b), [`13ffc56`](https://github.com/lsst-sqre/squareone/commit/13ffc56a5ff7ddd5c26205dde0ff92410bd71776)]:
  - @lsst-sqre/rubin-style-dictionary@0.8.0
  - @lsst-sqre/squared@0.15.1
  - @lsst-sqre/semaphore-client@0.5.0
  - @lsst-sqre/global-css@0.2.6

## 0.35.0

### Minor Changes

- [#510](https://github.com/lsst-sqre/squareone/pull/510) [`66a4ab2`](https://github.com/lsst-sqre/squareone/commit/66a4ab2146c218bb8f7b7207c00b6bcf29378479) Thanks [@jonathansick](https://github.com/jonathansick)! - Add two feature-flag config keys for the upcoming user notifications UI: `enableUserNotifications` (boolean, default `false`) and `userNotificationsPollIntervalSeconds` (number, default `300`). Both flow through the existing config pipeline — declared in `squareone.config.schema.json` with titles/descriptions/defaults, added to the `AppConfig` type, and defaulted in `squareone.config.yaml` — so they resolve via `getStaticConfig()` / `useStaticConfig()`. They ship `false`/`300` everywhere and no UI consumes them yet; the flag keeps the in-progress notifications feature hidden until it is released.

- [#514](https://github.com/lsst-sqre/squareone/pull/514) [`3d03f5c`](https://github.com/lsst-sqre/squareone/commit/3d03f5ce085980a7bf249e2dd528f428efc47f66) Thanks [@jonathansick](https://github.com/jonathansick)! - Add the deep-linkable user notification detail page at `/notifications/[id]` behind the `enableUserNotifications` flag. When the flag is off the route returns 404; when on, logged-in users (gated by `AuthRequired`) see the full message — the rendered-Markdown (`gfm`) summary as the page heading, the created date rendered in the reader's **local time with a timezone abbreviation** (e.g. `Jun 12, 2026, 10:10 AM PDT`, via a new `formatLocalTimestamp` helper), and a read-status badge, followed by the rendered-Markdown body — with a "Back to notifications" link, plus loading, terminal-unavailable, error, and 404/not-found states. **Previous/Next** links navigate to the adjacent inbox notifications (Previous = newer, Next = older), each showing the neighbor's summary snippet; neighbors are derived client-side from the (unfiltered) inbox list via `useUserNotifications`, since the Semaphore API exposes no neighbor endpoint (known limitation: neighbors come only from the first loaded page, `limit: 100`, so a notification beyond that window shows no prev/next). The new props-driven `UserNotificationDetailView` presentational component carries those states (with a Storybook story per state). Adds the dev mock `GET /api/dev/semaphore/v1/notifications/[id]` returning a single `UserNotificationFormatted` from the persistent user-notifications store (404 for an unknown id); it does not auto-mark the notification read. Display only — auto-mark-read on view is a later slice.

- [#514](https://github.com/lsst-sqre/squareone/pull/514) [`c094d12`](https://github.com/lsst-sqre/squareone/commit/c094d12b3e5b06e3f7d1e21dcfb089f35840c37b) Thanks [@jonathansick](https://github.com/jonathansick)! - Add the `/notifications` inbox page behind the `enableUserNotifications` flag. When the flag is off the route returns 404; when on, logged-in users (gated by `AuthRequired`) see their notifications listed newest-first with date, read status, and a rendered-Markdown (`gfm`) summary, plus a "Show unread only" toggle, "Load more" cursor paging with a total count, and loading/error/empty states. Adds the dev mock `GET /api/dev/semaphore/v1/notifications` honoring `unread`/`cursor`/`limit` with RFC 5988 `Link` + `X-Total-Count`, served from a persistent in-memory user-notifications store. That store replaces the temporary unread-count shim that previously drove the header badge: the badge now reflects the seeded notifications and any later marked read. Read-only in this slice — row selection, mark-read, and the per-message detail view land in later tasks.

- [#514](https://github.com/lsst-sqre/squareone/pull/514) [`8b5ed79`](https://github.com/lsst-sqre/squareone/commit/8b5ed79450913784b4c1b2b474dcb088fbe1fc15) Thanks [@jonathansick](https://github.com/jonathansick)! - Add explicit mark-read actions to the `/notifications` inbox (behind the `enableUserNotifications` flag). `UserNotificationsTableView` gains controlled row selection (a leading checkbox column with select-all, keyed by notification id), a bulk-actions `DropdownMenu` whose "Mark read" action is enabled only when at least one row is selected and marks the selection read (clearing it afterwards), and a "Mark all as read" button. The inbox container enumerates the unread ids on demand (the `?unread=true` list) for "Mark all as read" and routes both actions through `useMarkNotificationsRead`, whose shared cache invalidation updates the list, the unread count, and each affected detail without a manual refresh. The bulk dropdown is built to be extensible for future bulk actions.

### Patch Changes

- [#520](https://github.com/lsst-sqre/squareone/pull/520) [`a914e96`](https://github.com/lsst-sqre/squareone/commit/a914e96e3578ce4656dc202006355fcc7b912a7c) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @changesets/changelog-github from 0.5.2 to 0.7.0

- [#520](https://github.com/lsst-sqre/squareone/pull/520) [`a914e96`](https://github.com/lsst-sqre/squareone/commit/a914e96e3578ce4656dc202006355fcc7b912a7c) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @changesets/cli from 2.29.8 to 2.31.0

- [#518](https://github.com/lsst-sqre/squareone/pull/518) [`d4df26e`](https://github.com/lsst-sqre/squareone/commit/d4df26e66889b910641ef588afafa0919cef7fdc) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-a11y from 10.4.1 to 10.4.6

- [#518](https://github.com/lsst-sqre/squareone/pull/518) [`d4df26e`](https://github.com/lsst-sqre/squareone/commit/d4df26e66889b910641ef588afafa0919cef7fdc) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-docs from 10.4.1 to 10.4.6

- [#518](https://github.com/lsst-sqre/squareone/pull/518) [`d4df26e`](https://github.com/lsst-sqre/squareone/commit/d4df26e66889b910641ef588afafa0919cef7fdc) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-links from 10.4.1 to 10.4.6

- [#518](https://github.com/lsst-sqre/squareone/pull/518) [`d4df26e`](https://github.com/lsst-sqre/squareone/commit/d4df26e66889b910641ef588afafa0919cef7fdc) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-onboarding from 10.4.1 to 10.4.6

- [#518](https://github.com/lsst-sqre/squareone/pull/518) [`d4df26e`](https://github.com/lsst-sqre/squareone/commit/d4df26e66889b910641ef588afafa0919cef7fdc) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-themes from 10.4.1 to 10.4.6

- [#518](https://github.com/lsst-sqre/squareone/pull/518) [`d4df26e`](https://github.com/lsst-sqre/squareone/commit/d4df26e66889b910641ef588afafa0919cef7fdc) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-vitest from 10.4.1 to 10.4.6

- [#518](https://github.com/lsst-sqre/squareone/pull/518) [`d4df26e`](https://github.com/lsst-sqre/squareone/commit/d4df26e66889b910641ef588afafa0919cef7fdc) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/react-vite from 10.4.1 to 10.4.6

- [#520](https://github.com/lsst-sqre/squareone/pull/520) [`a914e96`](https://github.com/lsst-sqre/squareone/commit/a914e96e3578ce4656dc202006355fcc7b912a7c) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @turbo/gen from 2.9.18 to 2.10.0

- [#516](https://github.com/lsst-sqre/squareone/pull/516) [`f917b03`](https://github.com/lsst-sqre/squareone/commit/f917b034354e148db8f75ba47ff525f38fa13329) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @types/react from 19.2.14 to 19.2.17

- [#522](https://github.com/lsst-sqre/squareone/pull/522) [`14418c4`](https://github.com/lsst-sqre/squareone/commit/14418c41074e4e6159948a958ffc8f0c8e3adcb5) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump actions/checkout from 6 to 7

- [#517](https://github.com/lsst-sqre/squareone/pull/517) [`13e314a`](https://github.com/lsst-sqre/squareone/commit/13e314a0538587e2f8cb2af2190b4543e9ca464d) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump eslint-config-next from 16.2.7 to 16.2.9

- [#520](https://github.com/lsst-sqre/squareone/pull/520) [`a914e96`](https://github.com/lsst-sqre/squareone/commit/a914e96e3578ce4656dc202006355fcc7b912a7c) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump eslint-config-turbo from 2.8.3 to 2.10.0

- [#518](https://github.com/lsst-sqre/squareone/pull/518) [`d4df26e`](https://github.com/lsst-sqre/squareone/commit/d4df26e66889b910641ef588afafa0919cef7fdc) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump eslint-plugin-storybook from 10.4.1 to 10.4.6

- [#522](https://github.com/lsst-sqre/squareone/pull/522) [`14418c4`](https://github.com/lsst-sqre/squareone/commit/14418c41074e4e6159948a958ffc8f0c8e3adcb5) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump imjasonh/setup-crane from 0.6 to 0.7

- [#517](https://github.com/lsst-sqre/squareone/pull/517) [`13e314a`](https://github.com/lsst-sqre/squareone/commit/13e314a0538587e2f8cb2af2190b4543e9ca464d) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump next from 16.2.7 to 16.2.10

- [#519](https://github.com/lsst-sqre/squareone/pull/519) [`c116c4b`](https://github.com/lsst-sqre/squareone/commit/c116c4b8bb4c40a94cf0783308cc6c43ddc4ec8a) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump playwright from 1.60.0 to 1.61.1 in the playwright group across 1 directory

- [#516](https://github.com/lsst-sqre/squareone/pull/516) [`f917b03`](https://github.com/lsst-sqre/squareone/commit/f917b034354e148db8f75ba47ff525f38fa13329) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump react-dom from 19.2.4 to 19.2.7

- [#516](https://github.com/lsst-sqre/squareone/pull/516) [`f917b03`](https://github.com/lsst-sqre/squareone/commit/f917b034354e148db8f75ba47ff525f38fa13329) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump react from 19.2.4 to 19.2.7

- [#520](https://github.com/lsst-sqre/squareone/pull/520) [`a914e96`](https://github.com/lsst-sqre/squareone/commit/a914e96e3578ce4656dc202006355fcc7b912a7c) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump turbo from 2.9.14 to 2.10.0

- Updated dependencies [[`79cea8a`](https://github.com/lsst-sqre/squareone/commit/79cea8a96fa82e3155679c73ec7b5d3c0acdad82), [`7cf81df`](https://github.com/lsst-sqre/squareone/commit/7cf81dfd4e13dc825d23fba81edc066a08b4f299), [`c923dd7`](https://github.com/lsst-sqre/squareone/commit/c923dd754343ba36ad49577f95e1676ea7814dcd)]:
  - @lsst-sqre/semaphore-client@0.4.0
  - @lsst-sqre/squared@0.15.0

## 0.34.0

### Minor Changes

- [#506](https://github.com/lsst-sqre/squareone/pull/506) [`b0c1328`](https://github.com/lsst-sqre/squareone/commit/b0c13280fc8a7d572ca5de456821fe7520ab6ac9) Thanks [@jonathansick](https://github.com/jonathansick)! - Add a "Learn more about quotas" documentation link to the `/settings/quotas` Lede. The link is composed from the existing `docsBaseUrl` config value via the `getDocsUrl` helper, so it resolves to the environment-appropriate variant of the RSP docs (default `https://rsp.lsst.io/guides/life/quotas.html`, e.g. `https://rsp.lsst.io/v/usdfprod/guides/life/quotas.html` on USDF). It opens in the same tab, matching the homepage notebooks docs link, and needs no new config key or Phalanx change.

- [#487](https://github.com/lsst-sqre/squareone/pull/487) [`acdfcce`](https://github.com/lsst-sqre/squareone/commit/acdfcce6feb7aac2e7d074cad0bea455993313d8) Thanks [@jonathansick](https://github.com/jonathansick)! - Add the shared app plumbing the admin notifications UI builds on. A `useSemaphoreUrl` hook resolves the Semaphore base URL via Repertoire service discovery (mirroring `BroadcastBannerStack` and the RSC layout). A `RenderedMarkdown` client component (plus a `useRenderedMarkdown` hook / `renderMarkdownToHtml` helper) renders raw Markdown — including GFM — to HTML synchronously via the existing `remark`/`remark-gfm`/`remark-html` toolchain, for the table summary, detail body, and compose preview. Dev mock Semaphore admin endpoints back local development: `GET /semaphore/v1/admin/notifications` (filtered, cursor-paginated via the shared `mock-notifications` helper, with a `Link` header and `X-Total-Count`), `POST` (appends to an in-memory dev store), and `GET /semaphore/v1/admin/notifications/{id}`. The dev Repertoire discovery mock advertises the local Semaphore mock origin, and `admin:notifications` is included in the dev session scopes.

- [#491](https://github.com/lsst-sqre/squareone/pull/491) [`b02f601`](https://github.com/lsst-sqre/squareone/commit/b02f601bc5a14b8a65c814bf6007cb1c4bc8042b) Thanks [@jonathansick](https://github.com/jonathansick)! - Add the `/admin/notifications/new` compose page for sending admin user notifications. A presentational `NotificationForm` (props: `initialValues`, `onSubmit`, `isSubmitting`, `disabled`, `onCancel`) collects a required `recipient` and `summary` plus an optional `body`, authored in Markdown with a live `RenderedMarkdown` preview and a note that the summary is inline-only while the body supports full Markdown. Submit-time validation shows inline errors without losing input, and a "draft another" checkbox keeps the operator on the page after a successful send. The server `page.tsx` renders the client component inside a `<Suspense>` boundary, which reads `recipient`/`summary`/`body` query parameters via `useSearchParams()` to pre-fill the form (e.g. when drafting from an operational run book). On submit via `useCreateAdminNotification`, a checked "draft another" clears the form and shows an inline success confirmation; otherwise the page redirects to `/admin/notifications`. A failed send surfaces a clear inline error, and Cancel returns to the listing. The page inherits the admin section's `exec:admin` gate and additionally checks `loginInfo.scopes` for `admin:notifications`, showing an explanatory `Note` and disabling the form when it is absent rather than failing with a silent 403.

- [#490](https://github.com/lsst-sqre/squareone/pull/490) [`13eecf5`](https://github.com/lsst-sqre/squareone/commit/13eecf541bbe164824e6aac158237901ff508c76) Thanks [@jonathansick](https://github.com/jonathansick)! - Add the `/admin/notifications/[id]` detail page for admin user notifications. Reached by opening a single notification (under the inherited `exec:admin` gate), it renders the notification's summary and body as rendered Markdown — not raw — alongside its full metadata (id, recipient, sender, created time, and read status, shown as an Unread/Read badge plus the read timestamp). The page is addressable by URL via the server `page.tsx` (which derives its metadata from the route id), and an unknown id resolves to a graceful not-found state with a link back to the listing rather than a blank page. The presentational `NotificationDetailView` is driven entirely by props and ships with a Storybook story (loaded / read / no-body / loading / not-found / error) that runs as an interaction test. The listing's per-notification summaries now link to the matching detail page, so a notification can be opened directly from the table.

- [#489](https://github.com/lsst-sqre/squareone/pull/489) [`f80ec8d`](https://github.com/lsst-sqre/squareone/commit/f80ec8db0e3313b7e161a9ade3e6f984ee851092) Thanks [@jonathansick](https://github.com/jonathansick)! - Add the `/admin/notifications` listing page for admin user notifications. Reachable from the new "User notifications" admin sidebar entry (under the inherited `exec:admin` gate), it lists the most recent notifications in a `DataTable` — recipient, sender, created time, and a rendered-Markdown summary — with loading, empty, and error-with-retry states. Recipient, sender, and since/until date-range filters narrow and combine, a "clear all" resets them, and the active filters are captured in the URL query string (via the new `useAdminNotificationFilters` hook) so a filtered view can be bookmarked and reproduced. A caller-owned "Load more" control pages through older notifications with a shown-of-total count, and a "Compose" button links to the compose route. The presentational `NotificationFilters` and `NotificationsTableView` components are driven entirely by props and ship with Storybook stories (loading / loaded / empty / error) that run as interaction tests.

### Patch Changes

- [#486](https://github.com/lsst-sqre/squareone/pull/486) [`2ed71ac`](https://github.com/lsst-sqre/squareone/commit/2ed71acfa007227cb9b6721164d4279d6090bd77) Thanks [@jonathansick](https://github.com/jonathansick)! - Resolve Dependabot security advisories by updating vulnerable dependencies. `@sentry/nextjs` is bumped to `^10.58.0` (which drops the vulnerable transitive `uuid@9`) and `@turbo/gen` to `^2.9.18` (which drops the vulnerable `@turbo/workspaces`). The remaining advisories are addressed with `pnpm.overrides` in `pnpm-workspace.yaml` that pin vulnerable transitive packages up to their patched versions — including `vite` (7.3.5), `webpack` (5.107.2), `rollup`, `esbuild`, `postcss`, `ws`, `handlebars`, `lodash`/`lodash-es`, `minimatch`, `picomatch`, `glob`, `immutable`, `flatted`, `fast-uri`, `@babel/core`, `@opentelemetry/core`, and `js-yaml` (4.x). `vite` and `webpack` are also declared as root dev dependencies so pnpm applies the pinned versions to these otherwise auto-installed peer dependencies.

  This clears all 46 distinct advisories. The last holdout was `js-yaml@3.14.2`, pulled in only by the Changesets CLI (`@manypkg/get-packages` → `read-yaml-file@1.1.0`). Overriding its carrier `read-yaml-file` to `2.1.0` removes the js-yaml 3.x dependency: 2.1.0 keeps the same CommonJS `default`/`.sync` API that `@manypkg/get-packages` relies on but parses with `js-yaml@^4.0.0`, which the existing `js-yaml@>=4.0.0 <4.2.0 → 4.2.0` override lands on the patched 4.2.0. (`read-yaml-file@3` is ESM-only with renamed named exports and would break `@manypkg/get-packages`, so 2.1.0 is the highest compatible version.)

- [#492](https://github.com/lsst-sqre/squareone/pull/492) [`2644a9d`](https://github.com/lsst-sqre/squareone/commit/2644a9d28ef57142e3e173ac208e62b86c920af1) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump js-yaml from 4.2.0 to 5.0.0

- [#487](https://github.com/lsst-sqre/squareone/pull/487) [`b9ee15e`](https://github.com/lsst-sqre/squareone/commit/b9ee15e75819a3077b0611aba4fc80293a83437d) Thanks [@jonathansick](https://github.com/jonathansick)! - Resolve the Semaphore service URL from Repertoire service discovery instead of the static `semaphoreUrl` config field. The `useSemaphoreUrl` hook now derives the URL via `useRepertoireUrl` → `useServiceDiscovery(...).getSemaphoreUrl()` (mirroring the broadcast banner and the RSC layout), returning `undefined` while discovery is pending or when Repertoire/Semaphore is undiscovered so dependent queries stay gracefully disabled. `BroadcastBannerStack` is simplified to consume this consolidated hook rather than wiring up discovery inline.

  The `semaphoreUrl` config field is **deprecated** (marked `@deprecated` in `AppConfig` and `"deprecated": true` in the config schema) but intentionally retained: the schema is `additionalProperties: false`, so removing it would make existing Phalanx configurations that still set `semaphoreUrl` fail validation on deploy. No app code reads it any longer; it is slated for removal in a later change once Phalanx stops delivering it. The redundant dev `semaphoreUrl` entry is dropped from `squareone.config.yaml` since the dev Repertoire discovery mock already advertises the local Semaphore mock origin.

- [#489](https://github.com/lsst-sqre/squareone/pull/489) [`8747f33`](https://github.com/lsst-sqre/squareone/commit/8747f33cb0608257d48608c18d779d914e47f6f1) Thanks [@jonathansick](https://github.com/jonathansick)! - Add an optional `renderDetailRow` prop to `DataTable`. When provided, each data item renders as a two-row unit: the primary row of column cells, plus a full-width secondary row beneath it whose single cell spans every column. The detail `colSpan` tracks the leaf column count, leaving a clean path to a future expand-to-detail interaction with a dedicated expander column.

  The squareone admin notifications listing (`/admin/notifications`) uses this for a two-row layout: the sortable recipient, sender, and created columns now get the full table width (no more truncated headers), and the rendered-Markdown summary spans full-width beneath each row instead of competing for a column.

- Updated dependencies [[`8e195f6`](https://github.com/lsst-sqre/squareone/commit/8e195f67230bb1c056f52cb738685e8c3c9881a5), [`2933281`](https://github.com/lsst-sqre/squareone/commit/29332819e44dcea79e67dd99f98b247c5885f278), [`8747f33`](https://github.com/lsst-sqre/squareone/commit/8747f33cb0608257d48608c18d779d914e47f6f1), [`9caa7b3`](https://github.com/lsst-sqre/squareone/commit/9caa7b37dfc6e4268c39a327c636af506ba2887d)]:
  - @lsst-sqre/semaphore-client@0.3.0
  - @lsst-sqre/squared@0.14.0

## 0.33.0

### Minor Changes

- [#472](https://github.com/lsst-sqre/squareone/pull/472) [`9a8fa33`](https://github.com/lsst-sqre/squareone/commit/9a8fa33b0a3b8619a3294b3d9ea76c5d1bc7769a) Thanks [@jonathansick](https://github.com/jonathansick)! - Drive the `/api-aspect` endpoint listing from Repertoire service discovery.

  The page resolves discovery server-side and renders one section per dataset
  (`dp1`/`dp02`/`dp03`), so the endpoints are present in the server-rendered HTML
  with no client-side discovery fetch. The listing is embedded via an
  `<ApiEndpoints/>` MDX component (with a `headingLevel` prop, default `3`) so
  per-environment prose keeps control of the surrounding content. It degrades
  gracefully, mirroring the App Router layout's server-side discovery pattern: the
  listing is omitted when `repertoireUrl` is unset, and a brief "temporarily
  unavailable" notice (plus a server-side log) is shown when the discovery fetch
  fails.

  A curated presentation map layers human-readable content onto the raw
  discovery data:

  - Each dataset section header shows the display name (e.g. "Data Preview 1")
    linked to its documentation site, followed by the dataset description and a
    visible "Read the documentation" link sourced from the discovery `docs_url`
    field (with a dataset-named accessible label; omitted when `docs_url` is
    absent).
  - Each service name renders as plain, non-clickable text. When a service maps
    to an IVOA standard, a book-icon link beside the name points to the standard's
    documentation with a spec-specific accessible label and tooltip (e.g. "IVOA
    TAP docs", "IVOA SIA docs"). Mapped services use curated labels and the
    correct per-standard URLs (e.g. SIA v2 → the `sia-query-2.0` `/query` URL,
    HiPS → the `/list` URL); unmapped services fall back to their raw name and
    base URL.
  - Endpoint base URLs render as copyable monospace code text rather than
    anchors, since they are hit programmatically (TAP clients, notebooks) rather
    than clicked. An icon-only copy-to-clipboard button sits beside each URL with
    a per-endpoint accessible name.
  - Each dataset's endpoints render in an aligned two-column layout (label | URL)
    via a CSS grid + subgrid chain, so the URL column starts at the same
    x-position across every dataset, sized by the widest label on the page. On
    mobile (≤768px) each row collapses to a single column with the label stacked
    above its URL.

### Patch Changes

- [#458](https://github.com/lsst-sqre/squareone/pull/458) [`fee09f9`](https://github.com/lsst-sqre/squareone/commit/fee09f9c6c9c3a66308345e98b833cd817863d60) Thanks [@jonathansick](https://github.com/jonathansick)! - Attribute client-side Sentry events to the build's git commit SHA as the
  `release`, matching server/edge events.

  Browser events previously reported `release: null` because Turborepo's strict
  env mode stripped `SENTRY_RELEASE` from the `next build` environment, so the
  Sentry bundler plugin never injected a release into the client bundle (the
  server/edge SDKs were unaffected — they read `SENTRY_RELEASE` at runtime). Two
  complementary fixes:

  - Declare `SENTRY_RELEASE` in the `build` task's `env` in `turbo.json` so it
    reaches `withSentryConfig` at build time; the plugin now bakes the release
    into the client bundle and associates uploaded source maps with it. Using
    `env` (not `passThroughEnv`) also keys the build cache on the SHA, so a
    cached bundle baked with an older commit's release is never reused.
  - Thread the SHA (`getAppVersion().revision`) through `window.__SENTRY_CONFIG__`
    as `release`, alongside the existing runtime DSN/`version` injection, and use
    it in the client `Sentry.init`. This keeps the client release identical to
    the server's runtime value by construction.

  In local dev (no `SENTRY_RELEASE`), both paths degrade gracefully to an unset
  release as before.

- [#482](https://github.com/lsst-sqre/squareone/pull/482) [`7a2fcb3`](https://github.com/lsst-sqre/squareone/commit/7a2fcb314a2690264f025435880f334ed9af72cf) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump js-yaml from 4.1.1 to 4.2.0 in the security-patch group across 1 directory

- [#458](https://github.com/lsst-sqre/squareone/pull/458) [`c9fcda7`](https://github.com/lsst-sqre/squareone/commit/c9fcda7a3d44346ccd5b550873fbf1901549e58d) Thanks [@jonathansick](https://github.com/jonathansick)! - Add standard OCI image labels to the squareone Docker image.

  The runner stage now sets `org.opencontainers.image.source`, `url`, `title`,
  `description`, `vendor`, `licenses`, `revision`, and `version`. The `source`
  label links the GHCR package to its repository (inheriting the repo's
  visibility/access), and the static fields surface a title, description, and
  license on the package page. `version` comes from a new `VERSION` build arg and
  mirrors the image's primary tag: the release version for releases, and the
  branch-derived tag for PR/branch builds (e.g. `tickets-DM-55226`).

- [#458](https://github.com/lsst-sqre/squareone/pull/458) [`6eba665`](https://github.com/lsst-sqre/squareone/commit/6eba6658ab0cb5a4bdcba668417ab0969bc65fb3) Thanks [@jonathansick](https://github.com/jonathansick)! - Make the app's runtime `version` reflect the container image tag.

  The Dockerfile exposes the `VERSION` build arg as a `SQUAREONE_VERSION` runtime
  env in the runner stage, and `getAppVersion()` now reports it as `version` —
  the branch-derived tag for PR/branch builds (e.g. `tickets-DM-55226`), the
  release version for releases — falling back to the `package.json` version when
  unset (local `pnpm dev`/`pnpm build`). This flows to the `<head>`
  `squareone:version` meta tag and the `version` field bound on every server log
  record, and is reported to Sentry as a `build` context (server, edge, and
  client). Previously these all showed the stale `package.json` version on branch
  builds.

- [#460](https://github.com/lsst-sqre/squareone/pull/460) [`043894c`](https://github.com/lsst-sqre/squareone/commit/043894c07ccd08129f97d63ae1b10f7246ac4b2c) Thanks [@jonathansick](https://github.com/jonathansick)! - Classify React hydration errors in the client-side Sentry pipeline so browser-extension DOM noise stops drowning out genuine mismatches.

  A new pure `hydrationClassifier` module recognises React's recoverable hydration errors (codes 418/419/421/422/423/425 and the "Hydration failed" / "didn't match" message patterns) and, given a snapshot of the `<body>`/`<html>` attribute names, conservatively labels each event `extension`, `in-app`, or `unknown` — only calling it `extension` when a known extension marker (Grammarly, Dark Reader, password managers, etc.) is present alongside a hydration error. A `beforeSend` wrapper wired into `instrumentation-client.js` tags every event with `hydration.classification`, attaches the matched markers plus a body-attribute fingerprint as context, and regroups extension noise under a single mutable Sentry issue via a custom fingerprint. The event is always kept (never dropped), and the wrapper is defensive — it returns the event unchanged if `document` is unavailable or any internal error occurs.

- [#458](https://github.com/lsst-sqre/squareone/pull/458) [`67eee1f`](https://github.com/lsst-sqre/squareone/commit/67eee1f0e5678b8559c8f163a30a2b46b58c982d) Thanks [@jonathansick](https://github.com/jonathansick)! - Stamp the git commit SHA into the Docker image as the Sentry `release`.

  The Dockerfile takes a `SOURCE_COMMIT` build arg and exposes it as
  `SENTRY_RELEASE` in both the installer stage (so the Sentry bundler plugin marks
  client/server bundles and uploads source maps under the SHA) and the runner
  stage (so server/edge `Sentry.init` reports it at runtime); it also records the
  SHA in the `org.opencontainers.image.revision` OCI label. `next.config.js`,
  `sentry.server.config.js`, and `sentry.edge.config.js` now read
  `process.env.SENTRY_RELEASE`. Server/edge/client events carry the build's SHA
  instead of `null`, and the value degrades gracefully to no release when
  `SENTRY_RELEASE` is unset (e.g. local `pnpm dev`/`pnpm build`).

- [#462](https://github.com/lsst-sqre/squareone/pull/462) [`9d8069f`](https://github.com/lsst-sqre/squareone/commit/9d8069fc1413e17b12dda02dd802389674909376) Thanks [@jonathansick](https://github.com/jonathansick)! - Harden the App Router shell against browser-extension hydration noise and guard it against future SSR/CSR non-determinism.

  `<body>` now carries `suppressHydrationWarning` so attributes injected by browser extensions (Grammarly, password managers, Dark Reader, etc.) onto the `<body>` element no longer trip React's hydration warning — complementing the existing `<html suppressHydrationWarning>`. The suppression covers one level only (the `<body>` element's own attributes), not extension-injected child nodes. A deterministic-render audit of the shared shell chain (`layout` → `Header` / `PreHeader` / `HeaderNav` / `Login` / `UserMenu` → `BroadcastBannerStack` → `FooterRsc` → `PrimaryNavigation`) found it free of genuine SSR/CSR non-determinism — the auth path is guarded by a `hasMounted` two-pass, there is no theme-conditional rendering, and no time/random/locale-dependent output — so no production fixes were required. New shell render-determinism tests render each shell component twice with identical props and assert byte-identical server markup, guarding against future non-deterministic regressions.

- Updated dependencies [[`4a7c56a`](https://github.com/lsst-sqre/squareone/commit/4a7c56a1869677891ec9075314a08eb4d4289a92)]:
  - @lsst-sqre/repertoire-client@0.3.0
  - @lsst-sqre/gafaelfawr-client@2.0.0
  - @lsst-sqre/times-square-client@2.0.0

## 0.32.0

### Minor Changes

- [#443](https://github.com/lsst-sqre/squareone/pull/443) [`e02d0df`](https://github.com/lsst-sqre/squareone/commit/e02d0dfd742322bbb061deaee8331b575c541f75) Thanks [@jonathansick](https://github.com/jonathansick)! - Add `/admin/service-tokens` admin pages for creating and managing Gafaelfawr service tokens. The pages live in the admin section, so they inherit its `exec:admin` gate.

  - **Landing** (`/admin/service-tokens`) explains service tokens — machine access not tied to a user account — links to the [Gafaelfawr docs](https://gafaelfawr.lsst.io/user-guide/service-tokens.html), and offers entry points to create or look up tokens.
  - **Create** (`/admin/service-tokens/new`) provides a form for the bot username, scopes, expiration, and optional identity metadata (name/email/uid/gid/groups) under collapsible Advanced settings. The form is pre-fillable from query parameters (e.g. `?username=`, `?scopes=`, `?expiration=`). Creating a token also requires the `admin:token` scope; an admin without it sees a warning and a disabled form rather than a silent failure.
  - **Look up** (`/admin/service-tokens/search`) is URL-driven via `?q=<bot-username>`, listing that bot user's service tokens (each revocable) so a lookup can be bookmarked and shared.

### Patch Changes

- [#405](https://github.com/lsst-sqre/squareone/pull/405) [`1fe8816`](https://github.com/lsst-sqre/squareone/commit/1fe8816b415a23cf1b18e05517e291afbbfd441e) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @biomejs/biome from 2.3.12 to 2.3.14

- [#402](https://github.com/lsst-sqre/squareone/pull/402) [`538614a`](https://github.com/lsst-sqre/squareone/commit/538614a425f26b7a289be29fc2b77861bd6bbacb) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-a11y from 10.2.7 to 10.4.1

- [#402](https://github.com/lsst-sqre/squareone/pull/402) [`538614a`](https://github.com/lsst-sqre/squareone/commit/538614a425f26b7a289be29fc2b77861bd6bbacb) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-docs from 10.2.7 to 10.4.1

- [#402](https://github.com/lsst-sqre/squareone/pull/402) [`538614a`](https://github.com/lsst-sqre/squareone/commit/538614a425f26b7a289be29fc2b77861bd6bbacb) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-links from 10.2.7 to 10.4.1

- [#402](https://github.com/lsst-sqre/squareone/pull/402) [`538614a`](https://github.com/lsst-sqre/squareone/commit/538614a425f26b7a289be29fc2b77861bd6bbacb) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-onboarding from 10.2.7 to 10.4.1

- [#402](https://github.com/lsst-sqre/squareone/pull/402) [`538614a`](https://github.com/lsst-sqre/squareone/commit/538614a425f26b7a289be29fc2b77861bd6bbacb) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-themes from 10.2.7 to 10.2.8

- [#402](https://github.com/lsst-sqre/squareone/pull/402) [`538614a`](https://github.com/lsst-sqre/squareone/commit/538614a425f26b7a289be29fc2b77861bd6bbacb) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-vitest from 10.2.7 to 10.2.8

- [#402](https://github.com/lsst-sqre/squareone/pull/402) [`538614a`](https://github.com/lsst-sqre/squareone/commit/538614a425f26b7a289be29fc2b77861bd6bbacb) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/nextjs-vite from 10.2.7 to 10.2.8

- [#402](https://github.com/lsst-sqre/squareone/pull/402) [`538614a`](https://github.com/lsst-sqre/squareone/commit/538614a425f26b7a289be29fc2b77861bd6bbacb) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/react-vite from 10.2.7 to 10.2.8

- [#405](https://github.com/lsst-sqre/squareone/pull/405) [`1fe8816`](https://github.com/lsst-sqre/squareone/commit/1fe8816b415a23cf1b18e05517e291afbbfd441e) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @types/node from 22.19.7 to 22.19.11

- [#400](https://github.com/lsst-sqre/squareone/pull/400) [`f935c90`](https://github.com/lsst-sqre/squareone/commit/f935c902c98913adbe853bcd086124448b9498b2) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @types/react from 19.2.13 to 19.2.14 in the react group

- [#405](https://github.com/lsst-sqre/squareone/pull/405) [`1fe8816`](https://github.com/lsst-sqre/squareone/commit/1fe8816b415a23cf1b18e05517e291afbbfd441e) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @vitejs/plugin-react from 5.1.2 to 5.1.4

- [#443](https://github.com/lsst-sqre/squareone/pull/443) [`0d60843`](https://github.com/lsst-sqre/squareone/commit/0d60843b01f5918f56446d82d9b8f5735eb51486) Thanks [@jonathansick](https://github.com/jonathansick)! - Make the token-key details link optional in `AccessTokenItem` /
  `AccessTokensView`.

  `AccessTokenItem` gains a `showDetailsLink?: boolean` prop (default `true`).
  When `true` it keeps rendering the existing `/settings/tokens/<key>` details
  link on the token key; when `false` it renders the key as plain text (same
  styling, no anchor) for listings where that route does not resolve — such as
  service tokens. `AccessTokensView` gains the matching `showDetailsLink?:
boolean` prop (default `true`) and forwards it to each item, so the
  `/settings/tokens` user-token listing is unchanged.

- [#410](https://github.com/lsst-sqre/squareone/pull/410) [`0c414fc`](https://github.com/lsst-sqre/squareone/commit/0c414fc78a227473d0133c0599b2fa559269b62b) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump actions/create-github-app-token from 2 to 3

- [#410](https://github.com/lsst-sqre/squareone/pull/410) [`0c414fc`](https://github.com/lsst-sqre/squareone/commit/0c414fc78a227473d0133c0599b2fa559269b62b) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump actions/github-script from 8 to 9

- [#429](https://github.com/lsst-sqre/squareone/pull/429) [`6a28eb4`](https://github.com/lsst-sqre/squareone/commit/6a28eb4cd7e0502e3c3ea41094d7acf080a32247) Thanks [@jonathansick](https://github.com/jonathansick)! - Add the reusable `/admin` section scaffold, mirroring the `/settings`
  sidebar-layout pattern.

  - New `app/admin/layout.tsx` (server, loads config) → `AdminLayoutClient.tsx`
    (client, `usePathname()`) → shared `<SidebarLayout sidebarTitle="Admin">`,
    driven by a new flat `getAdminNavigation()` (a single `/admin/sentry` item, no
    categories).
  - New reusable `getFirstNavItemHref(navSections)` helper in the `SidebarLayout`
    module (exported from its `index.ts`): returns the first nav item's href, or
    `null` as a safe fallback for an empty nav.
  - `app/admin/page.tsx` index route redirects to the first sidebar nav item via
    that helper (currently `/admin/sentry`); reordering the nav changes the target
    with no other code change. An empty nav renders a fallback instead of
    redirecting.
  - Minimal `app/admin/sentry/page.tsx` placeholder so the redirect resolves.

  No access gating in this slice; the Phalanx ingress remains the deployment-time
  enforcement.

- [#406](https://github.com/lsst-sqre/squareone/pull/406) [`0d6b970`](https://github.com/lsst-sqre/squareone/commit/0d6b970e6ab9442bef073a0305ecc06838011e3f) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump ajv from 8.17.1 to 8.18.0 in the security-patch group across 1 directory

- [#443](https://github.com/lsst-sqre/squareone/pull/443) [`f40b6ab`](https://github.com/lsst-sqre/squareone/commit/f40b6ab39d69ed892a68a4e285092ffce79a603e) Thanks [@jonathansick](https://github.com/jonathansick)! - Add a dev-only `/dev` auth control panel (login/persona/scope toggles), mock `/auth/api/v1/login`, and exclude all dev mocks from production builds via `.dev` route files.

- [#418](https://github.com/lsst-sqre/squareone/pull/418) [`e6c0f92`](https://github.com/lsst-sqre/squareone/commit/e6c0f92e9ec92deacefb5aebac496a172494edb9) Thanks [@jonathansick](https://github.com/jonathansick)! - Fix the dev-mode Repertoire `/discovery` mock to return absolute service URLs so
  they pass URL-schema validation and are fetchable from server components.

  - The dev mock route previously overrode internal service URLs (gafaelfawr,
    semaphore, times-square) with bare relative paths (`/auth`, `/semaphore`, …).
    Those failed the repertoire-client `z.string().url()` schema, so
    `DiscoverySchema.parse()` threw a `ZodError` and the app silently fell back to
    empty discovery (no Semaphore broadcasts, etc.).
  - Relative paths are also unfetchable during server-side prefetch in
    `RootLayout`, where there is no document origin.
  - The mock now prefixes each overridden internal URL with the dev server's own
    origin (derived from the incoming request, so it stays port-agnostic). The
    pathnames are unchanged, so the existing `next.config.js` rewrites still route
    them to the local mock handlers.

- [#410](https://github.com/lsst-sqre/squareone/pull/410) [`0c414fc`](https://github.com/lsst-sqre/squareone/commit/0c414fc78a227473d0133c0599b2fa559269b62b) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump dorny/paths-filter from 3 to 4

- [#405](https://github.com/lsst-sqre/squareone/pull/405) [`1fe8816`](https://github.com/lsst-sqre/squareone/commit/1fe8816b415a23cf1b18e05517e291afbbfd441e) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump dotenv from 17.2.3 to 17.2.4

- [#402](https://github.com/lsst-sqre/squareone/pull/402) [`538614a`](https://github.com/lsst-sqre/squareone/commit/538614a425f26b7a289be29fc2b77861bd6bbacb) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump eslint-plugin-storybook from 10.2.7 to 10.2.8

- [#405](https://github.com/lsst-sqre/squareone/pull/405) [`1fe8816`](https://github.com/lsst-sqre/squareone/commit/1fe8816b415a23cf1b18e05517e291afbbfd441e) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump glob from 13.0.1 to 13.0.2

- [#399](https://github.com/lsst-sqre/squareone/pull/399) [`36a7ebe`](https://github.com/lsst-sqre/squareone/commit/36a7ebe62e8469a9ba31a1138543ead1203b84e2) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump imjasonh/setup-crane from 0.4 to 0.6 in the actions group

- [#412](https://github.com/lsst-sqre/squareone/pull/412) [`b4d0f20`](https://github.com/lsst-sqre/squareone/commit/b4d0f208a198e8493cac48eb55025c0dd0df9423) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump lodash from 4.17.23 to 4.18.1

- [#410](https://github.com/lsst-sqre/squareone/pull/410) [`0c414fc`](https://github.com/lsst-sqre/squareone/commit/0c414fc78a227473d0133c0599b2fa559269b62b) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump lsst-sqre/multiplatform-build-and-push/.github/workflows/build.yaml from 3 to 4

- [#402](https://github.com/lsst-sqre/squareone/pull/402) [`538614a`](https://github.com/lsst-sqre/squareone/commit/538614a425f26b7a289be29fc2b77861bd6bbacb) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump msw from 2.12.8 to 2.12.9

- [#407](https://github.com/lsst-sqre/squareone/pull/407) [`fe784ae`](https://github.com/lsst-sqre/squareone/commit/fe784ae354a42b25f4b9dbc81e2804cc94dfa691) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump next-mdx-remote from 5.0.0 to 6.0.0 in /apps/squareone in the npm_and_yarn group across 1 directory

- [#384](https://github.com/lsst-sqre/squareone/pull/384) [`119fd30`](https://github.com/lsst-sqre/squareone/commit/119fd3019442fa6feca5ff9f8ccef2d77705190e) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump next from 15.5.9 to 16.2.7

- [#403](https://github.com/lsst-sqre/squareone/pull/403) [`618ebd5`](https://github.com/lsst-sqre/squareone/commit/618ebd5d8cee3fd2ff4895e4d1823b51571b2603) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump playwright from 1.58.1 to 1.60.0 in the playwright group

- [#410](https://github.com/lsst-sqre/squareone/pull/410) [`0c414fc`](https://github.com/lsst-sqre/squareone/commit/0c414fc78a227473d0133c0599b2fa559269b62b) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump pnpm/action-setup from 4 to 6

- [#384](https://github.com/lsst-sqre/squareone/pull/384) [`5304900`](https://github.com/lsst-sqre/squareone/commit/5304900ba8a3e86461c1a3449f651de896cc8cf8) Thanks [@dependabot](https://github.com/apps/dependabot)! - Fix the `next/image` aspect-ratio warning ("width or height modified, but not the
  other") surfaced under Next.js 16, and the latent logo distortion behind it.

  - Footer partner logos now use a new `img.u-responsive-image` global utility
    (`max-width: 100%; width: auto; height: auto;`) so both dimensions scale together
    as the image fills its container.
  - The header triad logo keeps its controlled height: its computed width is now
    rounded to an integer (a fractional width attribute can never equal the rounded
    rendered width, which tripped the warning) and it uses `height: auto` so it scales
    proportionally on narrow viewports without expanding to the source image's natural
    size.

- [#402](https://github.com/lsst-sqre/squareone/pull/402) [`538614a`](https://github.com/lsst-sqre/squareone/commit/538614a425f26b7a289be29fc2b77861bd6bbacb) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump storybook from 10.2.10 to 10.2.10

- [#412](https://github.com/lsst-sqre/squareone/pull/412) [`b4d0f20`](https://github.com/lsst-sqre/squareone/commit/b4d0f208a198e8493cac48eb55025c0dd0df9423) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump turbo from 2.8.3 to 2.9.14

- [#415](https://github.com/lsst-sqre/squareone/pull/415) [`962305d`](https://github.com/lsst-sqre/squareone/commit/962305de7fe8e1290dcbbd539d7a970459c79995) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump vitest from 2.1.9 to 4.1.0

- [#412](https://github.com/lsst-sqre/squareone/pull/412) [`b4d0f20`](https://github.com/lsst-sqre/squareone/commit/b4d0f208a198e8493cac48eb55025c0dd0df9423) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump yaml from 2.8.2 to 2.8.3

- Updated dependencies [[`3ee4d61`](https://github.com/lsst-sqre/squareone/commit/3ee4d61e65f0a49fa0f2fa093528e6629564d140), [`5304900`](https://github.com/lsst-sqre/squareone/commit/5304900ba8a3e86461c1a3449f651de896cc8cf8)]:
  - @lsst-sqre/gafaelfawr-client@1.1.0
  - @lsst-sqre/global-css@0.2.5
  - @lsst-sqre/squared@0.13.1

## 0.31.0

### Minor Changes

- [#354](https://github.com/lsst-sqre/squareone/pull/354) [`2d91039`](https://github.com/lsst-sqre/squareone/commit/2d910391d908c9c573969c9246965a82debe9a49) Thanks [@jonathansick](https://github.com/jonathansick)! - Migrated four pages from Pages Router to App Router:

  - Home page (`/`)
  - Docs page (`/docs`)
  - Support page (`/support`)
  - API Aspect page (`/api-aspect`)

  Created the App Router foundation:

  - Root layout (`src/app/layout.tsx`) with PageShell integration
  - Providers wrapper (`src/app/providers.tsx`) for theme and config contexts
  - Force dynamic rendering to support runtime configuration loading

- [#383](https://github.com/lsst-sqre/squareone/pull/383) [`0d1bfc3`](https://github.com/lsst-sqre/squareone/commit/0d1bfc38b421c044c1483d3efcf0bb7771a9bc31) Thanks [@jonathansick](https://github.com/jonathansick)! - Integrate BroadcastBannerStack with Semaphore API via semaphore-client

  The BroadcastBannerStack component now fetches broadcast messages from the Semaphore API using the new `@lsst-sqre/semaphore-client` package. Key changes:

  - Prefetch broadcasts in the root layout using service discovery for the Semaphore API URL
  - Consolidate BroadcastBannerStack as a client component with React Query hydration
  - Remove the legacy maintenance category from BroadcastBanner
  - Add a mock Semaphore API endpoint (`/api/dev/semaphore/v1/broadcasts`) for local development

- [#385](https://github.com/lsst-sqre/squareone/pull/385) [`a713c75`](https://github.com/lsst-sqre/squareone/commit/a713c75b11ea5e51b1a60c81e21f75932771dc6f) Thanks [@jonathansick](https://github.com/jonathansick)! - Complete Pages Router removal

  Migrated the remaining Pages Router pages to App Router and deleted the entire `src/pages/` directory:

  - **terms page**: Migrated to `src/app/terms/page.tsx` as a server component
  - **enrollment pages**: Migrated 4 enrollment status pages (`pending-approval`, `pending-confirmation`, `thanks-for-signing-up`, `thanks-for-verifying`) to `src/app/enrollment/` using RSC MDX compilation via `compileMdxForRsc()`
  - **Deleted framework files**: `_app.tsx`, `_document.tsx`, `_error.tsx` (App Router uses `layout.tsx`, `error.tsx`)
  - **Deleted dev-only pages**: `login.tsx`, `logout.tsx`, `sentry-example-page.tsx`, `api/sentry-example-api.ts`
  - **Deleted legacy modules**: `AppConfigContext.tsx` (replaced by RSC `ConfigProvider`), `footerLoader.ts` (Pages Router MDX serialization), `loadConfigAndMdx()` helper

  Simplified `useStaticConfig` to only support the App Router `ConfigProvider` path, removing the `AppConfigContext` fallback branch. The `AppConfigContextValue` type is now re-exported from `useStaticConfig` for backward compatibility.

  squareone is now fully App Router — no Pages Router code remains.

- [#385](https://github.com/lsst-sqre/squareone/pull/385) [`a03bd17`](https://github.com/lsst-sqre/squareone/commit/a03bd17f21b7ae2d089bf8b8a9500cf9de2184ff) Thanks [@jonathansick](https://github.com/jonathansick)! - Add pino structured logging for server-side code

  - Replaced `console.*` calls in server-side code with pino structured JSON logging
  - Production outputs GKE-compatible JSON to stdout; development uses pino-pretty for readable output
  - Log level configurable via `LOG_LEVEL` environment variable (defaults to `info` in production, `debug` in development)
  - Config loading and MDX loading messages moved to `debug` level to reduce production noise
  - API route handlers use child loggers with route context for easier tracing
  - Client-side components remain unchanged (Sentry handles client error reporting)

- [#354](https://github.com/lsst-sqre/squareone/pull/354) [`2d91039`](https://github.com/lsst-sqre/squareone/commit/2d910391d908c9c573969c9246965a82debe9a49) Thanks [@jonathansick](https://github.com/jonathansick)! - New React Server Components-compatible utilities for loading server-side configuration and MDX content

  - **Config loading** (`src/lib/config/rsc/loader.ts`): Server-side configuration loading using React's `cache()` for request deduplication
  - **MDX compilation** (`src/lib/mdx/rsc/compiler.ts`): RSC-compatible MDX content compilation for server components
  - **ConfigProvider** (`src/contexts/rsc/ConfigProvider.tsx`): Context provider using React 19's `use()` hook to bridge server-loaded config to client components
  - **useStaticConfig** hook (`src/hooks/useStaticConfig.ts`) provides seamless configuration access across both router patterns

  These utilities enable the same configuration and content patterns used in Pages Router while leveraging RSC benefits like reduced client bundle size.

- [#357](https://github.com/lsst-sqre/squareone/pull/357) [`8d837f6`](https://github.com/lsst-sqre/squareone/commit/8d837f68b671f2f4ecafd41cc3d97ab4958c0baa) Thanks [@jonathansick](https://github.com/jonathansick)! - New `@lsst-sqre/repertoire-client` package for Rubin Science Platform service discovery

  This package provides a reusable client for the Repertoire API, enabling dynamic service discovery across monorepo apps:

  - **Zod schemas** for runtime validation of API responses
  - **ServiceDiscoveryQuery** class with convenience methods for querying applications, services, and datasets
  - **TanStack Query integration** with `discoveryQueryOptions()` for server prefetching and client-side caching
  - **useServiceDiscovery hook** for client components with automatic hydration support
  - **Mock data** for development and testing

  Integrated into squareone:

  - Added TanStack Query providers with server-side prefetching in root layout
  - Components can now use `useServiceDiscovery()` to check service availability
  - Service URLs dynamically discovered instead of hard-coded in configuration

- [#368](https://github.com/lsst-sqre/squareone/pull/368) [`0b3f783`](https://github.com/lsst-sqre/squareone/commit/0b3f783f6e2d5f90edde6a82c9dde0811211409c) Thanks [@jonathansick](https://github.com/jonathansick)! - Migrate Settings UI pages to App Router with TanStack Query

  **Migrated pages:**

  - `/settings` - Account overview with MDX content
  - `/settings/tokens` - Access token list with create button
  - `/settings/tokens/new` - Create new access token form
  - `/settings/tokens/[id]` - Token detail view
  - `/settings/tokens/history` - Token change history with pagination
  - `/settings/sessions` - Active sessions list
  - `/settings/sessions/[id]` - Session detail view
  - `/settings/sessions/history` - Session history with pagination
  - `/settings/quotas` - Resource quotas display

  **New components:**

  - `AuthRequired` - Reusable client component for auth-protected pages with login redirect
  - `SettingsLayoutClient` - App Router settings layout with sidebar navigation

- [#373](https://github.com/lsst-sqre/squareone/pull/373) [`454db1b`](https://github.com/lsst-sqre/squareone/commit/454db1b4cd68ef1df315e073365f5d8da9e530f6) Thanks [@jonathansick](https://github.com/jonathansick)! - Migrate Times Square pages to App Router

  All Times Square pages now use Next.js App Router instead of Pages Router:

  - `/times-square` - Home page with GitHub repository listing
  - `/times-square/github/[...tsSlug]` - GitHub notebook viewer
  - `/times-square/github-pr/[owner]/[repo]/[commit]` - PR preview landing page
  - `/times-square/github-pr/[owner]/[repo]/[commit]/[...tsSlug]` - PR notebook viewer

  Key implementation details:

  - **TimesSquareUrlParametersProvider** - Consolidated provider using App Router navigation APIs (`useParams`, `usePathname`, `useSearchParams`); removed separate Pages Router variant
  - **Shared layout** - `layout.tsx` handles service availability checks (404 if Times Square not configured) and wraps all pages with `WideContentLayout`
  - **Client components** - SSE updates handled via `TimesSquareHtmlEventsProvider` in client component wrappers
  - **Config access** - Migrated from `useAppConfig` to `useStaticConfig` which works with both routers
  - **TimesSquareParametersClient** - Updated to use `next/navigation` hooks instead of `next/router`

  This completes the Times Square App Router migration as part of the broader squareone modernization effort.

- [#373](https://github.com/lsst-sqre/squareone/pull/373) [`771eb09`](https://github.com/lsst-sqre/squareone/commit/771eb096cff7624f9ed38acd8f26263e46da15b3) Thanks [@jonathansick](https://github.com/jonathansick)! - Migrate Times Square hooks from SWR to TanStack Query

  All Times Square components now use hooks from `@lsst-sqre/times-square-client` instead of local SWR-based implementations:

  - `TimesSquareParametersClient` - uses `useTimesSquarePage` for parameter metadata
  - `TimesSquareGitHubPagePanelClient` - uses `useTimesSquarePage` for page info
  - `TimesSquareHtmlEventsProviderClient` - uses `useTimesSquarePage` for events URL
  - `TimesSquareNotebookViewerClient` - uses `useTimesSquarePage` and `useHtmlStatus` for notebook display
  - `TimesSquareMainGitHubNavClient` - uses `useGitHubContents` for navigation tree
  - `TimesSquarePrGitHubNavClient` - uses `useGitHubPrContents` for PR preview navigation
  - PR Preview Page - uses `useGitHubPrContents` for check status and PR details

  Deleted legacy SWR hooks:

  - `apps/squareone/src/hooks/useTimesSquarePage.ts`
  - `apps/squareone/src/components/TimesSquareNotebookViewer/useHtmlStatus.ts`
  - `apps/squareone/src/components/TimesSquareMainGitHubNav/useGitHubContentsListing.ts`
  - `apps/squareone/src/components/TimesSquarePrGitHubNav/useGitHubPrContentsListing.ts`

### Patch Changes

- [#361](https://github.com/lsst-sqre/squareone/pull/361) [`3914272`](https://github.com/lsst-sqre/squareone/commit/39142723cc43696f25f887f428ae3c84d9a9fefc) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @biomejs/biome from 2.3.8 to 2.3.12

- [#394](https://github.com/lsst-sqre/squareone/pull/394) [`67ebfe8`](https://github.com/lsst-sqre/squareone/commit/67ebfe85aa14b073f611d8792ae302d6615ab72e) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @isaacs/brace-expansion from 5.0.0 to 5.0.1 in the security-patch group across 0 directory

- [#345](https://github.com/lsst-sqre/squareone/pull/345) [`df80f21`](https://github.com/lsst-sqre/squareone/commit/df80f21c4c540d96f0d208155b9ec7c1b06607b1) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @sentry/nextjs from 10.27.0 to 10.35.0 in the runtime group

- [#344](https://github.com/lsst-sqre/squareone/pull/344) [`a9c0c82`](https://github.com/lsst-sqre/squareone/commit/a9c0c8264ea25f0f5e972fa29568d78fa7216af7) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-a11y from 10.1.4 to 10.2.7

- [#344](https://github.com/lsst-sqre/squareone/pull/344) [`a9c0c82`](https://github.com/lsst-sqre/squareone/commit/a9c0c8264ea25f0f5e972fa29568d78fa7216af7) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-docs from 10.1.4 to 10.2.7

- [#344](https://github.com/lsst-sqre/squareone/pull/344) [`a9c0c82`](https://github.com/lsst-sqre/squareone/commit/a9c0c8264ea25f0f5e972fa29568d78fa7216af7) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-links from 10.1.4 to 10.2.7

- [#344](https://github.com/lsst-sqre/squareone/pull/344) [`a9c0c82`](https://github.com/lsst-sqre/squareone/commit/a9c0c8264ea25f0f5e972fa29568d78fa7216af7) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-onboarding from 10.1.4 to 10.2.7

- [#344](https://github.com/lsst-sqre/squareone/pull/344) [`a9c0c82`](https://github.com/lsst-sqre/squareone/commit/a9c0c8264ea25f0f5e972fa29568d78fa7216af7) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-themes from 10.1.4 to 10.2.7

- [#344](https://github.com/lsst-sqre/squareone/pull/344) [`a9c0c82`](https://github.com/lsst-sqre/squareone/commit/a9c0c8264ea25f0f5e972fa29568d78fa7216af7) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-vitest from 10.1.4 to 10.1.11

- [#359](https://github.com/lsst-sqre/squareone/pull/359) [`f0010d1`](https://github.com/lsst-sqre/squareone/commit/f0010d1473ea2639f1126ca715daaf1544a518af) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/nextjs-vite from 10.1.7 to 10.1.11

- [#344](https://github.com/lsst-sqre/squareone/pull/344) [`a9c0c82`](https://github.com/lsst-sqre/squareone/commit/a9c0c8264ea25f0f5e972fa29568d78fa7216af7) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/react-vite from 10.1.4 to 10.1.11

- [#372](https://github.com/lsst-sqre/squareone/pull/372) [`0a92d04`](https://github.com/lsst-sqre/squareone/commit/0a92d04973ad4428b13244118be373a903e16230) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @tanstack/react-query from 5.90.12 to 5.90.19 in the misc group

- [#361](https://github.com/lsst-sqre/squareone/pull/361) [`3914272`](https://github.com/lsst-sqre/squareone/commit/39142723cc43696f25f887f428ae3c84d9a9fefc) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @testing-library/react from 16.3.0 to 16.3.2

- [#362](https://github.com/lsst-sqre/squareone/pull/362) [`b9c6ec6`](https://github.com/lsst-sqre/squareone/commit/b9c6ec6123d92ee9f51c3e8db8d24674c5a70168) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @turbo/gen from 2.6.3 to 2.8.3

- [#361](https://github.com/lsst-sqre/squareone/pull/361) [`3914272`](https://github.com/lsst-sqre/squareone/commit/39142723cc43696f25f887f428ae3c84d9a9fefc) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @types/node from 22.19.1 to 22.19.7 in the dev group

- [#365](https://github.com/lsst-sqre/squareone/pull/365) [`58052ea`](https://github.com/lsst-sqre/squareone/commit/58052eabaed4393a0d36c047a01ca8fb84706799) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @types/react from 19.2.7 to 19.2.13 in the react group

- [#361](https://github.com/lsst-sqre/squareone/pull/361) [`3914272`](https://github.com/lsst-sqre/squareone/commit/39142723cc43696f25f887f428ae3c84d9a9fefc) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @vitejs/plugin-react from 5.1.1 to 5.1.2

- [#354](https://github.com/lsst-sqre/squareone/pull/354) [`2d91039`](https://github.com/lsst-sqre/squareone/commit/2d910391d908c9c573969c9246965a82debe9a49) Thanks [@jonathansick](https://github.com/jonathansick)! - Add App Router error boundaries

  Added error handling for the App Router migration:

  - `error.tsx`: Catches errors in route segments and displays a recovery UI
  - `global-error.tsx`: Root-level error boundary for errors in the layout itself

  Both integrate with the existing design system and provide user-friendly error recovery options.

- [#385](https://github.com/lsst-sqre/squareone/pull/385) [`b2ab600`](https://github.com/lsst-sqre/squareone/commit/b2ab6001c0a1fb04f749ea0591c20833568e0b4e) Thanks [@jonathansick](https://github.com/jonathansick)! - Add optional structured logger injection to client packages

  - Added a `Logger` type to each client package (`repertoire-client`, `semaphore-client`, `gafaelfawr-client`, `times-square-client`) matching pino's `(obj, msg)` calling convention
  - All `console.log`, `console.error`, and `console.warn` calls replaced with structured logger calls using `debug`, `error`, and `warn` levels
  - Logger is accepted as an optional parameter; when omitted, a console-based default preserves existing behavior for client-side and test usage
  - squareone's server-side layout now passes its pino logger to `discoveryQueryOptions`, `fetchServiceDiscovery`, and `broadcastsQueryOptions` for structured JSON output on GKE

- [#343](https://github.com/lsst-sqre/squareone/pull/343) [`73cd26e`](https://github.com/lsst-sqre/squareone/commit/73cd26e183caa8f5d51270c0c4f1ca50f32391b1) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump eslint-config-next from 15.5.7 to 15.5.12

- [#362](https://github.com/lsst-sqre/squareone/pull/362) [`b9c6ec6`](https://github.com/lsst-sqre/squareone/commit/b9c6ec6123d92ee9f51c3e8db8d24674c5a70168) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump eslint-config-turbo from 2.6.3 to 2.8.3

- [#386](https://github.com/lsst-sqre/squareone/pull/386) [`dd3a96b`](https://github.com/lsst-sqre/squareone/commit/dd3a96b5eaa205db856f2591f94547b88cbcb006) Thanks [@dependabot](https://github.com/apps/dependabot)! - Migrate ESLint configuration to v9 flat config format

  - Replace legacy `.eslintrc.js` files with `eslint.config.mjs` across all packages and apps
  - Convert shared `@lsst-sqre/eslint-config` to export a flat config array using `eslint-config-turbo/flat` and `FlatCompat` for `eslint-config-next`
  - Add `@eslint/eslintrc` dependency for FlatCompat bridging where native flat config is not yet available
  - Remove inline `eslintConfig` from squareone's `package.json` in favor of a standalone `eslint.config.mjs`
  - Add explicit `lint` script to squareone

- [#344](https://github.com/lsst-sqre/squareone/pull/344) [`a9c0c82`](https://github.com/lsst-sqre/squareone/commit/a9c0c8264ea25f0f5e972fa29568d78fa7216af7) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump eslint-plugin-storybook from 10.1.4 to 10.1.11

- [#386](https://github.com/lsst-sqre/squareone/pull/386) [`dd3a96b`](https://github.com/lsst-sqre/squareone/commit/dd3a96b5eaa205db856f2591f94547b88cbcb006) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump eslint from 8.57.1 to 9.26.0

- [#385](https://github.com/lsst-sqre/squareone/pull/385) [`713fa38`](https://github.com/lsst-sqre/squareone/commit/713fa386d86a2689b7117d34718546cf9b56e96a) Thanks [@jonathansick](https://github.com/jonathansick)! - Filter internal muster services from API rate limits display

  - Filtered out `muster-` prefixed services from the API Rate Limits section in the quotas settings view, as these are internal services not meaningful to users
  - The Rate Limits section now hides entirely when no user-facing services remain after filtering

- [#382](https://github.com/lsst-sqre/squareone/pull/382) [`5676a89`](https://github.com/lsst-sqre/squareone/commit/5676a89131e09b3944244ad6ee3f45ce1a2f4894) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump lightningcss-cli from 1.30.2 to 1.31.1

- [#382](https://github.com/lsst-sqre/squareone/pull/382) [`5676a89`](https://github.com/lsst-sqre/squareone/commit/5676a89131e09b3944244ad6ee3f45ce1a2f4894) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump lightningcss from 1.30.2 to 1.31.1

- [#378](https://github.com/lsst-sqre/squareone/pull/378) [`3532ade`](https://github.com/lsst-sqre/squareone/commit/3532adeb0e511a2dff2c59838351d55ac498bd8e) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump lodash from 4.17.21 to 4.17.23 in the security-patch group across 1 directory

- [#391](https://github.com/lsst-sqre/squareone/pull/391) [`643b9cb`](https://github.com/lsst-sqre/squareone/commit/643b9cb90c89203bbe57e9562ef3bd2c7825ad56) Thanks [@jonathansick](https://github.com/jonathansick)! - Migrate icons from FontAwesome and react-feather to lucide-react

  **squared package:**

  - Replaced `@fortawesome/fontawesome-svg-core`, `@fortawesome/free-solid-svg-icons`, `@fortawesome/react-fontawesome`, and `react-feather` with `lucide-react` as the unified icon library
  - Updated all components (IconPill, Button, ClipboardButton, DateTimePicker, Modal, Select) to use Lucide icon components
  - Fixed IconPill icon vertical alignment by replacing `font-size: 0.9em` with `vertical-align: text-bottom` for proper SVG baseline alignment
  - Updated component prop types from FontAwesome `[IconPrefix, IconName]` tuples to `LucideIcon` component references
  - Updated Storybook stories and tests to use Lucide icons

  **squareone app:**

  - Migrated all components from FontAwesome and react-feather imports to lucide-react
  - Removed FontAwesome library initialization (`styles/icons.ts`) and CSS import from root layout
  - Removed `react-feather` type declarations
  - Added a custom `GitHubIcon` SVG component for the GitHub logo (not available in lucide-react)
  - Updated icon CSS from `font-size`/`margin-right` patterns to `width`/`height`/flexbox for proper SVG alignment
  - Removed FontAwesome mock from test setup

- [#385](https://github.com/lsst-sqre/squareone/pull/385) [`d259248`](https://github.com/lsst-sqre/squareone/commit/d2592488e603d376bcd35feb73d3b6da4b940b63) Thanks [@jonathansick](https://github.com/jonathansick)! - Migrate mock API routes from Pages Router to App Router

  Migrated all 12 development mock API routes from Pages Router (`pages/api/dev/`) to App Router Route Handlers (`src/app/api/dev/`):

  - Authentication routes: `user-info`, `login`, `logout`
  - Times Square pages routes: page list, page metadata, HTML content, HTML status, and SSE events
  - Times Square GitHub routes: directory tree and slug-based page lookup
  - Times Square GitHub PR routes: PR metadata and PR page preview

  Key changes:

  - Replaced `NextApiRequest`/`NextApiResponse` with Web API `Request`/`Response` and `NextResponse`
  - Converted SSE streaming from Node.js `res.write()` to Web Streams API (`ReadableStream`)
  - Dynamic route params now use `Promise`-based access (Next.js 15+ pattern)
  - Deleted the `src/pages/api/dev/` directory entirely

- [#364](https://github.com/lsst-sqre/squareone/pull/364) [`7c7123a`](https://github.com/lsst-sqre/squareone/commit/7c7123afda56a5fb6256e224a6ab3300883ca6e6) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump msw from 2.12.4 to 2.12.7

- [#341](https://github.com/lsst-sqre/squareone/pull/341) [`dda7c4b`](https://github.com/lsst-sqre/squareone/commit/dda7c4b018b70f842757f6a77200f0689661ea81) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump next from 15.5.7 to 15.5.12

- [#396](https://github.com/lsst-sqre/squareone/pull/396) [`cf7bd89`](https://github.com/lsst-sqre/squareone/commit/cf7bd893f75ecef804e15c72c4e052c9f206e9a1) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump playwright from 1.57.0 to 1.58.1 in the playwright group

- [#385](https://github.com/lsst-sqre/squareone/pull/385) [`a713c75`](https://github.com/lsst-sqre/squareone/commit/a713c75b11ea5e51b1a60c81e21f75932771dc6f) Thanks [@jonathansick](https://github.com/jonathansick)! - Post-migration cleanup: remove SWR, migrate next/router references

  - Removed `swr` dependency (fully replaced by TanStack Query)
  - Migrated all `next/router` references to `next/navigation` in test setup, `TokenHistoryView` tests, and `NewTokenPage` Storybook story
  - Updated Storybook story parameters from Pages Router `router`/`query` format to App Router `navigation`/`searchParams` format
  - Updated `CLAUDE.md` and `.github/copilot-instructions.md` to reflect App Router-only architecture, RSC config patterns, and TanStack Query

- [#345](https://github.com/lsst-sqre/squareone/pull/345) [`df80f21`](https://github.com/lsst-sqre/squareone/commit/df80f21c4c540d96f0d208155b9ec7c1b06607b1) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump react-day-picker from 9.11.2 to 9.13.0

- [#342](https://github.com/lsst-sqre/squareone/pull/342) [`4c8991c`](https://github.com/lsst-sqre/squareone/commit/4c8991ce4a614e8a07a816a3e7024f65a549eb40) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump react-dom from 19.2.1 to 19.2.4

- [#345](https://github.com/lsst-sqre/squareone/pull/345) [`df80f21`](https://github.com/lsst-sqre/squareone/commit/df80f21c4c540d96f0d208155b9ec7c1b06607b1) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump react-hook-form from 7.66.1 to 7.71.1

- [#342](https://github.com/lsst-sqre/squareone/pull/342) [`4c8991c`](https://github.com/lsst-sqre/squareone/commit/4c8991ce4a614e8a07a816a3e7024f65a549eb40) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump react from 19.2.1 to 19.2.4

- [#336](https://github.com/lsst-sqre/squareone/pull/336) [`bf8e71a`](https://github.com/lsst-sqre/squareone/commit/bf8e71a27eb92749dd59ccccd494a5e3993788ff) Thanks [@copilot-swe-agent](https://docs.github.com/en/enterprise-cloud@latest/copilot/concepts/copilot-surfaces/copilot-on-github)! - Add TypeScript interfaces for Sentry configuration type safety. Introduces a shared `SentryConfig` interface in the config loader and uses it in `_document.tsx` to replace `any` types, improving type safety and removing biome-ignore lint suppressions.

- [#344](https://github.com/lsst-sqre/squareone/pull/344) [`a9c0c82`](https://github.com/lsst-sqre/squareone/commit/a9c0c8264ea25f0f5e972fa29568d78fa7216af7) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump storybook from 10.1.4 to 10.1.11

- [#345](https://github.com/lsst-sqre/squareone/pull/345) [`df80f21`](https://github.com/lsst-sqre/squareone/commit/df80f21c4c540d96f0d208155b9ec7c1b06607b1) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump swr from 2.3.6 to 2.3.8

- [#362](https://github.com/lsst-sqre/squareone/pull/362) [`b9c6ec6`](https://github.com/lsst-sqre/squareone/commit/b9c6ec6123d92ee9f51c3e8db8d24674c5a70168) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump turbo from 2.6.3 to 2.8.3

- [#361](https://github.com/lsst-sqre/squareone/pull/361) [`3914272`](https://github.com/lsst-sqre/squareone/commit/39142723cc43696f25f887f428ae3c84d9a9fefc) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump yaml from 2.8.1 to 2.8.2

- Updated dependencies [[`0a774e8`](https://github.com/lsst-sqre/squareone/commit/0a774e80f3529d1edd845144b853caecc3864743), [`b2ab600`](https://github.com/lsst-sqre/squareone/commit/b2ab6001c0a1fb04f749ea0591c20833568e0b4e), [`dd3a96b`](https://github.com/lsst-sqre/squareone/commit/dd3a96b5eaa205db856f2591f94547b88cbcb006), [`65ba6a5`](https://github.com/lsst-sqre/squareone/commit/65ba6a562d9fced7bce8a9f9074c1f3919af9e38), [`643b9cb`](https://github.com/lsst-sqre/squareone/commit/643b9cb90c89203bbe57e9562ef3bd2c7825ad56), [`8d837f6`](https://github.com/lsst-sqre/squareone/commit/8d837f68b671f2f4ecafd41cc3d97ab4958c0baa), [`49e148f`](https://github.com/lsst-sqre/squareone/commit/49e148f8e301664e18ac44b78531bd738b559dc8), [`5d29200`](https://github.com/lsst-sqre/squareone/commit/5d292008607c9ba4fcb72da79b8427227cb471e0), [`5dba6a8`](https://github.com/lsst-sqre/squareone/commit/5dba6a88de1bba974ef796b0b8a5c3cc65803867)]:
  - @lsst-sqre/semaphore-client@0.2.0
  - @lsst-sqre/repertoire-client@0.2.0
  - @lsst-sqre/gafaelfawr-client@1.0.0
  - @lsst-sqre/times-square-client@1.0.0
  - @lsst-sqre/squared@0.13.0

## 0.30.0

### Minor Changes

- [#323](https://github.com/lsst-sqre/squareone/pull/323) [`e033943`](https://github.com/lsst-sqre/squareone/commit/e033943623ef1e0f6fc0171f16f40d819ba3b7a9) Thanks [@jonathansick](https://github.com/jonathansick)! - Migrate BroadcastBanner button to squared Button component

- [#325](https://github.com/lsst-sqre/squareone/pull/325) [`7109e44`](https://github.com/lsst-sqre/squareone/commit/7109e444364f0a049fdb231da517970958ceb401) Thanks [@jonathansick](https://github.com/jonathansick)! - Add Card, CardGroup, and Note components to squared package

  New components for documentation and content display:

  - **Card**: A content card with shadow and hover border when wrapped in links. Uses CSS Modules with design tokens.
  - **CardGroup**: A responsive CSS Grid container for Card components with configurable `minCardWidth` and `gap` props.
  - **Note**: A callout/note container with floating badge. Supports four types with distinct colors: `note` (red), `warning` (orange), `tip` (green), and `info` (blue).

  The squareone docs page now imports these components from squared instead of using local styled-components implementations. This is part of the ongoing styled-components to CSS Modules migration.

- [#331](https://github.com/lsst-sqre/squareone/pull/331) [`b71c274`](https://github.com/lsst-sqre/squareone/commit/b71c2747282ace95872b71edde87c75be17d47a3) Thanks [@jonathansick](https://github.com/jonathansick)! - Migrate static page components from styled-components to CSS Modules

  This change converts the following component groups to CSS Modules styling:

  **Layout Core Components**

  - `Page` - Main page wrapper component
  - `MainContent` - Content area wrapper
  - `WideContentLayout` - Full-width content layout

  **Header Components**

  - `Header` - Main site header
  - `HeaderNav` - Navigation links in header
  - `PreHeader` - Above-header section
  - `Login` - User login/logout controls

  **Footer Components**

  - `Footer` - Main site footer
  - `FooterComponents` - Footer sub-components (social links, copyright)

  **Sidebar Components**

  - `Sidebar` - Sidebar container
  - `SidebarLayout` - Layout with sidebar
  - `SidebarNavItem` - Individual navigation items
  - `SidebarNavSection` - Navigation section groupings
  - `MobileMenuToggle` - Mobile menu hamburger button

  **Homepage Components**

  - `HomepageHero` - Landing page hero section
  - `FullBleedBackgroundImageSection` - Full-width background image sections

  **Typography Components**

  - `Typography` - Text styling components

  **Static Page Components**

  - `Section` - Content section component used in docs and support pages

  This migration moves the squareone app closer to eliminating styled-components in favor of CSS Modules with design tokens, improving consistency with the squared component library architecture.

- [#332](https://github.com/lsst-sqre/squareone/pull/332) [`d61c458`](https://github.com/lsst-sqre/squareone/commit/d61c45840fdfd28d7ab27818e7f16bdab70898dc) Thanks [@jonathansick](https://github.com/jonathansick)! - Migrate Times Square components from styled-components to CSS Modules

  This change completes the CSS Modules migration for all Times Square notebook execution components, replacing styled-components with CSS Modules and design tokens.

  **Times Square App Layout**

  - `TimesSquareApp` - Main app layout wrapper
  - `Sidebar` - Times Square sidebar with navigation

  **GitHub Navigation Components**

  - `TimesSquareGitHubNav` - File tree navigation
  - `Directory` - Directory entries with expandable folders
  - `Page` - Notebook page entries with current state highlighting
  - `TimesSquareMainGitHubNavClient` - Main branch navigation container
  - `TimesSquarePrGitHubNavClient` - PR preview navigation container

  **GitHub PR Badge Components**

  - `GitHubPrBadge` - PR state badges with dynamic colors
  - `GitHubPrTitle` - PR header with title and subtitle
  - `GitHubCheckBadge` - CI check status badges

  **Notebook Viewer Components**

  - `TimesSquareNotebookViewerClient` - Notebook iframe viewer
  - `ParameterInput` - Form input wrapper with labels
  - `StringInput` - Text input with error state styling
  - `TimesSquareParametersClient` - Parameter form container

  **Page Panel Components**

  - `TimesSquareGitHubPagePanel` - Page info container
  - `TimesSquareGitHubPagePanelClient` - Client-side page panel
  - `ExecStats` - Execution statistics and recompute button
  - `GitHubEditLink` - Link to edit notebook on GitHub
  - `IpynbDownloadLink` - Notebook download link

  **Page Files**

  - GitHub PR landing page (`[commit].tsx`)

  **Button Migration**

  Replaced the custom `Button` component with `@lsst-sqre/squared` Button component, using appropriate variants (`appearance="outline"`, `tone="danger"`, `size="sm"`). The old `Button/` component directory has been deleted.

  **Dynamic Styling Patterns**

  - Uses `clsx` for conditional classes (current page highlighting, error states)
  - Uses CSS custom properties for dynamic colors (PR state colors)
  - Uses inline styles for computed color values (check badge colors)

### Patch Changes

- [#329](https://github.com/lsst-sqre/squareone/pull/329) [`8f01ffc`](https://github.com/lsst-sqre/squareone/commit/8f01ffc2ce706d37dc8e54fc6bee0e2b4393d7a1) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-a11y from 10.0.8 to 10.1.3

- [#329](https://github.com/lsst-sqre/squareone/pull/329) [`8f01ffc`](https://github.com/lsst-sqre/squareone/commit/8f01ffc2ce706d37dc8e54fc6bee0e2b4393d7a1) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-docs from 10.0.8 to 10.1.3

- [#329](https://github.com/lsst-sqre/squareone/pull/329) [`8f01ffc`](https://github.com/lsst-sqre/squareone/commit/8f01ffc2ce706d37dc8e54fc6bee0e2b4393d7a1) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-links from 10.0.8 to 10.1.3

- [#329](https://github.com/lsst-sqre/squareone/pull/329) [`8f01ffc`](https://github.com/lsst-sqre/squareone/commit/8f01ffc2ce706d37dc8e54fc6bee0e2b4393d7a1) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-onboarding from 10.0.8 to 10.1.3

- [#329](https://github.com/lsst-sqre/squareone/pull/329) [`8f01ffc`](https://github.com/lsst-sqre/squareone/commit/8f01ffc2ce706d37dc8e54fc6bee0e2b4393d7a1) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-themes from 10.0.8 to 10.1.3

- [#329](https://github.com/lsst-sqre/squareone/pull/329) [`8f01ffc`](https://github.com/lsst-sqre/squareone/commit/8f01ffc2ce706d37dc8e54fc6bee0e2b4393d7a1) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-vitest from 10.0.8 to 10.1.3

- [#330](https://github.com/lsst-sqre/squareone/pull/330) [`2a03f41`](https://github.com/lsst-sqre/squareone/commit/2a03f41ac06781be85dcd304b0107333dc8f17c1) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @turbo/gen from 2.6.1 to 2.6.3

- [#339](https://github.com/lsst-sqre/squareone/pull/339) [`827d024`](https://github.com/lsst-sqre/squareone/commit/827d024ad17de517381851440365d1d0126f6fdc) Thanks [@jonathansick](https://github.com/jonathansick)! - Fix API rate limit time window description

  Updated the rate limit description in QuotasView to correctly state that API rate limits are measured over a 60 second window (reset every minute) instead of the previous incorrect 15 minute window description.

- [#323](https://github.com/lsst-sqre/squareone/pull/323) [`f767cf1`](https://github.com/lsst-sqre/squareone/commit/f767cf1d622d7800419fa0ebe0fbf56cea4c1182) Thanks [@jonathansick](https://github.com/jonathansick)! - Fix BroadcastBanner button baseline alignment

- [#328](https://github.com/lsst-sqre/squareone/pull/328) [`8001bac`](https://github.com/lsst-sqre/squareone/commit/8001bacaa33b308e07536e9992db29c551f392a7) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump eslint-config-next from 15.5.6 to 15.5.7 in the nextjs group

- [#330](https://github.com/lsst-sqre/squareone/pull/330) [`2a03f41`](https://github.com/lsst-sqre/squareone/commit/2a03f41ac06781be85dcd304b0107333dc8f17c1) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump eslint-config-turbo from 2.6.1 to 2.6.3

- [#334](https://github.com/lsst-sqre/squareone/pull/334) [`3fc5955`](https://github.com/lsst-sqre/squareone/commit/3fc59553ee9907512e76cffc047a1acffdc05637) Thanks [@jonathansick](https://github.com/jonathansick)! - Migrate from next/legacy/image to next/image

  Upgraded the remaining Image components from the legacy `next/legacy/image` import to the modern `next/image` component. This is part of the Next.js 15 upgrade to remove deprecated APIs.

  **Components updated:**

  - `PreHeader` - Header logo image
  - `Footer` - Agency partner logos
  - `FooterComponents` - PartnerLogos MDX component

  **Changes:**

  - Replaced `import Image from 'next/legacy/image'` with `import Image from 'next/image'`
  - Added responsive styling with `style={{ maxWidth: '100%', width: 'auto', height: 'auto' }}` to maintain aspect ratios
  - Both `width` and `height` set to `'auto'` to satisfy Next.js 13+ Image component requirements

  The SidebarLayout component had minor whitespace cleanup.

- [#334](https://github.com/lsst-sqre/squareone/pull/334) [`611bf95`](https://github.com/lsst-sqre/squareone/commit/611bf95b36bed119cc15ac7a0c20fdf6557a3337) Thanks [@jonathansick](https://github.com/jonathansick)! - Migrate to modern next/Link behavior

  Removed the `legacyBehavior` prop from Next.js Link components across the application. This is part of the Next.js 15 upgrade to use the modern Link API.

  **Components updated:**

  - `HeaderNav` - Internal navigation trigger links
  - `TimesSquareGitHubNav/Page` - Page links in the GitHub navigation sidebar

  **Changes:**

  - Removed `legacyBehavior` and `passHref` props from Link components
  - Updated `InternalTriggerLink` to use `PrimaryNavigation.TriggerLink` with `asChild` pattern, passing the `active` state to support active link styling

- [#321](https://github.com/lsst-sqre/squareone/pull/321) [`24c8c39`](https://github.com/lsst-sqre/squareone/commit/24c8c39195c9c8726ca3564535a4eddbdcf6f688) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump next from 15.5.6 to 15.5.7

- [#327](https://github.com/lsst-sqre/squareone/pull/327) [`2cd11b4`](https://github.com/lsst-sqre/squareone/commit/2cd11b4c1486a5140384ed727bb27d06f5a5fc41) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump react-dom from 19.2.0 to 19.2.1

- [#327](https://github.com/lsst-sqre/squareone/pull/327) [`2cd11b4`](https://github.com/lsst-sqre/squareone/commit/2cd11b4c1486a5140384ed727bb27d06f5a5fc41) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump react from 19.2.0 to 19.2.1

- [#333](https://github.com/lsst-sqre/squareone/pull/333) [`b603d1e`](https://github.com/lsst-sqre/squareone/commit/b603d1e8030dda45ce38b522261c392bbcd788ba) Thanks [@jonathansick](https://github.com/jonathansick)! - Remove deprecated amp config inherited from defaultConfig

  The Next.js config was spreading `defaultConfig` which included the deprecated `amp` configuration option. This caused deprecation warnings during builds. The fix removes the unnecessary `defaultConfig` spread since Next.js applies sensible defaults automatically, and we only need to specify our custom configuration options.

- [#335](https://github.com/lsst-sqre/squareone/pull/335) [`6085ca2`](https://github.com/lsst-sqre/squareone/commit/6085ca20d97f32c5cb42df346501d89116b3eb5c) Thanks [@jonathansick](https://github.com/jonathansick)! - Remove styled-components dependency from squareone

  This completes the CSS Modules migration by removing all styled-components configuration, dependencies, and documentation references from the monorepo.

  **Code Changes**

  - Remove `ServerStyleSheet` SSR configuration from `_document.tsx` (Sentry config injection retained)
  - Remove `styledComponents: true` compiler option from `next.config.js`
  - Remove styled-components module declaration from `src/types/index.d.ts`
  - Remove `styled-components` and `@types/styled-components` dependencies from package.json

  **Documentation Updates**

  - Update CLAUDE.md, README.md, and `.github/copilot-instructions.md` to reflect CSS Modules as the standard styling approach
  - Remove styled-components RST reference from docs epilog

  **Development Tooling**

  - Remove styled-components VS Code extension from `.devcontainer/devcontainer.json`
  - Update Storybook decorator comment (GlobalStyles is CSS-based, not styled-components)

  All styling in both the squared package and squareone app now uses CSS Modules.

- [#330](https://github.com/lsst-sqre/squareone/pull/330) [`2a03f41`](https://github.com/lsst-sqre/squareone/commit/2a03f41ac06781be85dcd304b0107333dc8f17c1) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump turbo from 2.6.1 to 2.6.3

- Updated dependencies [[`2bb920e`](https://github.com/lsst-sqre/squareone/commit/2bb920e5408659f061490d306d36770686debe3c), [`7109e44`](https://github.com/lsst-sqre/squareone/commit/7109e444364f0a049fdb231da517970958ceb401), [`611bf95`](https://github.com/lsst-sqre/squareone/commit/611bf95b36bed119cc15ac7a0c20fdf6557a3337)]:
  - @lsst-sqre/squared@0.12.0

## 0.29.0

### Minor Changes

- [#302](https://github.com/lsst-sqre/squareone/pull/302) [`f2a2796`](https://github.com/lsst-sqre/squareone/commit/f2a27965161c3c2bd22aaed7cb278ed767f6bfdb) Thanks [@jonathansick](https://github.com/jonathansick)! - Add MDX-configurable footer

  The page footer can now be customized using MDX content. This enables deployments to customize footer content (contact information, legal notices, institutional links) without code changes. The new `footerMdxPath` configuration sets the path to the footer MDX file relative to `mdxDir` (defaults to `footer.mdx`).

- [#302](https://github.com/lsst-sqre/squareone/pull/302) [`8fa6d87`](https://github.com/lsst-sqre/squareone/commit/8fa6d8704269c1c8e1bae6a046f1b253d46d0b56) Thanks [@jonathansick](https://github.com/jonathansick)! - Add runtime-configurable header logo

  The header logo can now be customized at runtime through the AppConfig system, enabling per-deployment branding without code changes. The custom header can be an external image URL (`headerLogoUrl` configuration), or embedded base64-encoded image data (`headerLogoData` + `headerLogoMimeType` configurations). When using custom logos, `headerLogoWidth` and `headerLogoHeight` must be provided to ensure correct display dimensions.

### Patch Changes

- [#311](https://github.com/lsst-sqre/squareone/pull/311) [`4384760`](https://github.com/lsst-sqre/squareone/commit/4384760b584f9ce0016be80b135e2d3bf5a0c85a) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @biomejs/biome from 2.3.5 to 2.3.8 in the dev group

- [#319](https://github.com/lsst-sqre/squareone/pull/319) [`23add82`](https://github.com/lsst-sqre/squareone/commit/23add826a9d67f5ba76fa3137a5090454f92c057) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @changesets/changelog-github from 0.5.1 to 0.5.2

- [#319](https://github.com/lsst-sqre/squareone/pull/319) [`23add82`](https://github.com/lsst-sqre/squareone/commit/23add826a9d67f5ba76fa3137a5090454f92c057) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @changesets/cli from 2.29.7 to 2.29.8

- [#310](https://github.com/lsst-sqre/squareone/pull/310) [`eb581d8`](https://github.com/lsst-sqre/squareone/commit/eb581d896045b19938c8a4c74f10ef2e8887e78b) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @sentry/nextjs from 10.25.0 to 10.26.0 in the sentry group

- [#314](https://github.com/lsst-sqre/squareone/pull/314) [`cb29422`](https://github.com/lsst-sqre/squareone/commit/cb2942217317a43905b53d3bcb4b7eda3a81a1b2) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @sentry/node from 10.26.0 to 10.27.0 in the security-patch group across 0 directory

- [#306](https://github.com/lsst-sqre/squareone/pull/306) [`c2dfea7`](https://github.com/lsst-sqre/squareone/commit/c2dfea714e28f724daa72f83aaaf19f8ac2094b0) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-a11y from 10.0.7 to 10.0.8

- [#306](https://github.com/lsst-sqre/squareone/pull/306) [`c2dfea7`](https://github.com/lsst-sqre/squareone/commit/c2dfea714e28f724daa72f83aaaf19f8ac2094b0) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-docs from 10.0.7 to 10.0.8

- [#306](https://github.com/lsst-sqre/squareone/pull/306) [`c2dfea7`](https://github.com/lsst-sqre/squareone/commit/c2dfea714e28f724daa72f83aaaf19f8ac2094b0) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-links from 10.0.7 to 10.0.8

- [#306](https://github.com/lsst-sqre/squareone/pull/306) [`c2dfea7`](https://github.com/lsst-sqre/squareone/commit/c2dfea714e28f724daa72f83aaaf19f8ac2094b0) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-onboarding from 10.0.7 to 10.0.8

- [#306](https://github.com/lsst-sqre/squareone/pull/306) [`c2dfea7`](https://github.com/lsst-sqre/squareone/commit/c2dfea714e28f724daa72f83aaaf19f8ac2094b0) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-themes from 10.0.7 to 10.0.8

- [#306](https://github.com/lsst-sqre/squareone/pull/306) [`c2dfea7`](https://github.com/lsst-sqre/squareone/commit/c2dfea714e28f724daa72f83aaaf19f8ac2094b0) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-vitest from 10.0.7 to 10.0.8

- [#306](https://github.com/lsst-sqre/squareone/pull/306) [`c2dfea7`](https://github.com/lsst-sqre/squareone/commit/c2dfea714e28f724daa72f83aaaf19f8ac2094b0) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/nextjs-vite from 10.0.7 to 10.0.8

- [#306](https://github.com/lsst-sqre/squareone/pull/306) [`c2dfea7`](https://github.com/lsst-sqre/squareone/commit/c2dfea714e28f724daa72f83aaaf19f8ac2094b0) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/react-vite from 10.0.7 to 10.0.8

- [#303](https://github.com/lsst-sqre/squareone/pull/303) [`e7230dd`](https://github.com/lsst-sqre/squareone/commit/e7230dde9790122f6a183065b5b62d678ecab58a) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @types/react from 19.2.3 to 19.2.7 in the react group

- [#308](https://github.com/lsst-sqre/squareone/pull/308) [`a25b28b`](https://github.com/lsst-sqre/squareone/commit/a25b28b53676bc55a2650dcafa3daa97aeb01df0) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @types/styled-components from 5.1.35 to 5.1.36 in the styling group

- [#309](https://github.com/lsst-sqre/squareone/pull/309) [`b93f4fb`](https://github.com/lsst-sqre/squareone/commit/b93f4fbb9115f01e356b312e8e8572c2c18faf6f) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @vitejs/plugin-react from 5.1.0 to 5.1.1 in the build-tools group

- [#316](https://github.com/lsst-sqre/squareone/pull/316) [`ff41341`](https://github.com/lsst-sqre/squareone/commit/ff41341ad32efa624b2d5b1829181a583512db49) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump actions/checkout from 5 to 6

- [#306](https://github.com/lsst-sqre/squareone/pull/306) [`c2dfea7`](https://github.com/lsst-sqre/squareone/commit/c2dfea714e28f724daa72f83aaaf19f8ac2094b0) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump eslint-plugin-storybook from 10.0.7 to 10.0.8

- [#305](https://github.com/lsst-sqre/squareone/pull/305) [`0dc1a75`](https://github.com/lsst-sqre/squareone/commit/0dc1a75c72f15fe1584f695f59aad650df9c2036) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump glob from 12.0.0 to 13.0.0

- [#316](https://github.com/lsst-sqre/squareone/pull/316) [`ff41341`](https://github.com/lsst-sqre/squareone/commit/ff41341ad32efa624b2d5b1829181a583512db49) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump lsst-sqre/multiplatform-build-and-push/.github/workflows/build.yaml from 2 to 3

- [#312](https://github.com/lsst-sqre/squareone/pull/312) [`9d3b09a`](https://github.com/lsst-sqre/squareone/commit/9d3b09aacc78e6186555449174849f6f6e92f897) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump msw from 2.12.1 to 2.12.3

- [#318](https://github.com/lsst-sqre/squareone/pull/318) [`374e3cc`](https://github.com/lsst-sqre/squareone/commit/374e3ccf1c5964ab1298d948c952edc442f28002) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump playwright from 1.56.1 to 1.57.0 in the playwright group

- [#307](https://github.com/lsst-sqre/squareone/pull/307) [`8b1ab0f`](https://github.com/lsst-sqre/squareone/commit/8b1ab0f0a1735888ca29d719f2511dae1dc0bcaf) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump react-day-picker from 9.11.1 to 9.11.2 in the date-handling group

- [#313](https://github.com/lsst-sqre/squareone/pull/313) [`11304c6`](https://github.com/lsst-sqre/squareone/commit/11304c6d2305ca265a4207a7fed302ec5e9c4119) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump react-hook-form from 7.66.0 to 7.66.1

- [#306](https://github.com/lsst-sqre/squareone/pull/306) [`c2dfea7`](https://github.com/lsst-sqre/squareone/commit/c2dfea714e28f724daa72f83aaaf19f8ac2094b0) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump storybook from 10.0.7 to 10.0.8

## 0.28.5

### Patch Changes

- [#295](https://github.com/lsst-sqre/squareone/pull/295) [`8190c5a`](https://github.com/lsst-sqre/squareone/commit/8190c5af9ac6e9975930923ae71abc8f90eabeae) Thanks [@jonathansick](https://github.com/jonathansick)! - Adopt Biome as primary code formatter

  Replaced Prettier with Biome for formatting JavaScript, TypeScript, JSON, and CSS files. Biome provides faster formatting with better tooling integration while maintaining the same code style. Prettier is retained exclusively for YAML file formatting.

  Key changes:

  - Added Biome configuration matching existing Prettier formatting rules
  - Updated CI workflow to check Biome formatting
  - Configured VSCode to use Biome as the default formatter
  - Updated pre-commit hooks (lint-staged) to run Biome
  - Applied Biome formatting across the entire codebase
  - Cleaned up unused imports exposed by Biome's import organization

  Developer impact:

  - Formatting commands changed: Use `pnpm run biome:format` instead of `pnpm run format`
  - VSCode will now use Biome for auto-formatting JavaScript/TypeScript files
  - YAML files continue to use Prettier formatting
  - package.json files are intentionally excluded from automatic formatting to avoid conflicts with pnpm and dependabot

- [#298](https://github.com/lsst-sqre/squareone/pull/298) [`4f37d09`](https://github.com/lsst-sqre/squareone/commit/4f37d09b5ac6ee258a013d6c44849a35298111ec) Thanks [@jonathansick](https://github.com/jonathansick)! - Add Biome linting alongside ESLint for comprehensive code quality

  Enabled Biome's linting capabilities to complement the existing ESLint setup, creating a hybrid approach that leverages the strengths of both tools.

  **Biome linting features:**

  - Fast, modern linting for JavaScript/TypeScript/JSON/CSS
  - All recommended rule groups enabled (accessibility, complexity, correctness, performance, security, style, suspicious)
  - Severity-based exit behavior: errors block builds, warnings are visible but non-blocking
  - Integrated with the same `biome check` command used for formatting

  **Linting strategy:**

  - Biome provides fast feedback for common issues with auto-fix capabilities
  - ESLint continues to run via Turborepo for comprehensive rule coverage and framework-specific rules
  - Both tools run in CI for thorough code quality validation

  **Code quality improvements:**

  - Resolved 152 Biome linting violations across the codebase
  - Fixed unused variables and unreachable code
  - Replaced `any` types with `unknown` or proper types for better type safety
  - Fixed accessibility issues (ARIA roles, button types, semantic elements)
  - Eliminated unnecessary code fragments and shadowed restricted names
  - Added missing React imports for JSX transform compatibility

  Developer impact:

  - Use `pnpm biome:lint` for fast local linting with auto-fix
  - Use `pnpm lint` for comprehensive ESLint checks via Turborepo
  - Both checks run in CI and `pnpm localci` for pre-push validation
  - VSCode configured to show Biome diagnostics in real-time

- [#298](https://github.com/lsst-sqre/squareone/pull/298) [`4f37d09`](https://github.com/lsst-sqre/squareone/commit/4f37d09b5ac6ee258a013d6c44849a35298111ec) Thanks [@jonathansick](https://github.com/jonathansick)! - Improve CI validation with better tooling and local testing

  Enhanced the GitHub Actions CI workflow and local development validation to catch issues earlier and provide better feedback:

  **New validation tools:**

  - Docker version validation ensures Dockerfile versions match package.json before builds
  - Prettier YAML formatting check catches configuration file formatting issues
  - Biome formatting and linting integrated into CI pipeline

  **localci improvements:**

  - Comprehensive local CI simulation matching production workflow exactly
  - Execution order mirrors CI: Docker validation → formatting → linting → type-check → tests → build
  - Catches all CI issues locally before pushing

  **CI workflow enhancements:**

  - Renamed linting steps for clarity ("ESLint" instead of generic "Lint")
  - Proper Biome severity handling: errors fail builds, warnings are visible but non-blocking
  - Optimized type-check dependencies to enable better parallelization

  Developer impact:

  - Run `pnpm localci` to validate changes exactly as CI will before pushing
  - Earlier detection of Docker version mismatches
  - YAML formatting validation prevents workflow file issues
  - Faster feedback loop with local validation matching CI behavior

- [#299](https://github.com/lsst-sqre/squareone/pull/299) [`62a81bc`](https://github.com/lsst-sqre/squareone/commit/62a81bc54462e2360e17cc8acf58c9c32a9bed2b) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump glob from 11.0.3 to 12.0.0

- [#297](https://github.com/lsst-sqre/squareone/pull/297) [`67085a9`](https://github.com/lsst-sqre/squareone/commit/67085a9ff092996df44a3b5fe66d957e47391cc2) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump js-yaml from 4.1.0 to 4.1.1 in the security-patch group across 1 directory

- [#295](https://github.com/lsst-sqre/squareone/pull/295) [`8190c5a`](https://github.com/lsst-sqre/squareone/commit/8190c5af9ac6e9975930923ae71abc8f90eabeae) Thanks [@jonathansick](https://github.com/jonathansick)! - Automate Playwright browser installation in CI

  Added automatic Playwright browser installation script that runs during CI setup. This eliminates manual browser installation steps and ensures the correct browser versions are always available for testing.

  The installation script detects the CI environment and automatically installs Playwright browsers when needed, improving CI reliability and reducing setup complexity.

- Updated dependencies [[`8190c5a`](https://github.com/lsst-sqre/squareone/commit/8190c5af9ac6e9975930923ae71abc8f90eabeae), [`4f37d09`](https://github.com/lsst-sqre/squareone/commit/4f37d09b5ac6ee258a013d6c44849a35298111ec)]:
  - @lsst-sqre/squared@0.11.1

## 0.28.4

### Patch Changes

- [#259](https://github.com/lsst-sqre/squareone/pull/259) [`ba1633c`](https://github.com/lsst-sqre/squareone/commit/ba1633cccbb8331592fe209c26e9a7e0c4d844ef) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @radix-ui/react-label from 2.1.7 to 2.1.8

- [#259](https://github.com/lsst-sqre/squareone/pull/259) [`ba1633c`](https://github.com/lsst-sqre/squareone/commit/ba1633cccbb8331592fe209c26e9a7e0c4d844ef) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @radix-ui/react-visually-hidden from 1.2.3 to 1.2.4

- [#263](https://github.com/lsst-sqre/squareone/pull/263) [`f0f29ef`](https://github.com/lsst-sqre/squareone/commit/f0f29ef9957b6bbdce7aa3f21c872e3938df39a3) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @sentry/nextjs from 10.8.0 to 10.25.0 in the sentry group

- [#279](https://github.com/lsst-sqre/squareone/pull/279) [`fc4e806`](https://github.com/lsst-sqre/squareone/commit/fc4e806547d421d672e0e78412dc3d4a6bb0b903) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-a11y from 10.0.6 to 10.0.7

- [#279](https://github.com/lsst-sqre/squareone/pull/279) [`fc4e806`](https://github.com/lsst-sqre/squareone/commit/fc4e806547d421d672e0e78412dc3d4a6bb0b903) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-docs from 10.0.6 to 10.0.7

- [#279](https://github.com/lsst-sqre/squareone/pull/279) [`fc4e806`](https://github.com/lsst-sqre/squareone/commit/fc4e806547d421d672e0e78412dc3d4a6bb0b903) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-links from 10.0.6 to 10.0.7

- [#279](https://github.com/lsst-sqre/squareone/pull/279) [`fc4e806`](https://github.com/lsst-sqre/squareone/commit/fc4e806547d421d672e0e78412dc3d4a6bb0b903) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-onboarding from 10.0.6 to 10.0.7

- [#279](https://github.com/lsst-sqre/squareone/pull/279) [`fc4e806`](https://github.com/lsst-sqre/squareone/commit/fc4e806547d421d672e0e78412dc3d4a6bb0b903) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-themes from 10.0.6 to 10.0.7

- [#279](https://github.com/lsst-sqre/squareone/pull/279) [`fc4e806`](https://github.com/lsst-sqre/squareone/commit/fc4e806547d421d672e0e78412dc3d4a6bb0b903) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/addon-vitest from 10.0.6 to 10.0.7

- [#279](https://github.com/lsst-sqre/squareone/pull/279) [`fc4e806`](https://github.com/lsst-sqre/squareone/commit/fc4e806547d421d672e0e78412dc3d4a6bb0b903) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/nextjs-vite from 10.0.6 to 10.0.7

- [#279](https://github.com/lsst-sqre/squareone/pull/279) [`fc4e806`](https://github.com/lsst-sqre/squareone/commit/fc4e806547d421d672e0e78412dc3d4a6bb0b903) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @storybook/react-vite from 10.0.6 to 10.0.7

- [#255](https://github.com/lsst-sqre/squareone/pull/255) [`5a7c20e`](https://github.com/lsst-sqre/squareone/commit/5a7c20e23172a66bfd06b7d3ffe64d1918763e90) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @testing-library/jest-dom from 6.8.0 to 6.9.1 in the testing-library group

- [#273](https://github.com/lsst-sqre/squareone/pull/273) [`28644d0`](https://github.com/lsst-sqre/squareone/commit/28644d0cbab26003fe1e3a6fe856337f09d7627f) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @turbo/gen from 2.6.0 to 2.6.1

- [#287](https://github.com/lsst-sqre/squareone/pull/287) [`b145d65`](https://github.com/lsst-sqre/squareone/commit/b145d65bb77ee135c6c238f2c977c93c22424086) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @types/node from 24.10.0 to 24.10.1

- [#252](https://github.com/lsst-sqre/squareone/pull/252) [`4fa4584`](https://github.com/lsst-sqre/squareone/commit/4fa45848df9497ef6012b961596684481f2a5445) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @types/react-dom from 19.1.9 to 19.2.3

- [#252](https://github.com/lsst-sqre/squareone/pull/252) [`4fa4584`](https://github.com/lsst-sqre/squareone/commit/4fa45848df9497ef6012b961596684481f2a5445) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @types/react from 19.1.12 to 19.2.3

- [#261](https://github.com/lsst-sqre/squareone/pull/261) [`fe635ef`](https://github.com/lsst-sqre/squareone/commit/fe635ef7a0c09ee3c28374e588717d5d3f0646da) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @types/styled-components from 5.1.34 to 5.1.35 in the styling group

- [#262](https://github.com/lsst-sqre/squareone/pull/262) [`1cff726`](https://github.com/lsst-sqre/squareone/commit/1cff72645e54ab79df0a85b1eef03f2290de5f67) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @vitejs/plugin-react from 5.0.2 to 5.1.0 in the build-tools group

- [#246](https://github.com/lsst-sqre/squareone/pull/246) [`dc8cc3f`](https://github.com/lsst-sqre/squareone/commit/dc8cc3f57ca666d1523079a0f0bcb5c775a3e3ab) Thanks [@jonathansick](https://github.com/jonathansick)! - Update Node.js from 22.13.0 to 22.21.1

  This infrastructure update brings the latest LTS improvements, bug fixes, and security patches from Node.js 22. Updated in:

  - `.nvmrc` for local development environment
  - `apps/squareone/Dockerfile` for production Docker builds
  - GitHub Actions workflows automatically use the `.nvmrc` version

  Developers should run `nvm use` to switch to the new Node.js version locally.

- [#246](https://github.com/lsst-sqre/squareone/pull/246) [`2af16dd`](https://github.com/lsst-sqre/squareone/commit/2af16dd28503456b304701b22126f53a8718db98) Thanks [@jonathansick](https://github.com/jonathansick)! - Pre-install pnpm in Docker base image to eliminate startup download

  The Dockerfile now uses `corepack prepare pnpm@10.20.0 --activate` in the base stage to download and cache pnpm during the image build. This eliminates the "Corepack is about to download..." message and network request that previously occurred on every container startup.

  This improves container startup time and reliability, especially in environments with restricted network access.

- [#246](https://github.com/lsst-sqre/squareone/pull/246) [`8158829`](https://github.com/lsst-sqre/squareone/commit/8158829cfa67fd27a82fc732e1f192f8cda2a630) Thanks [@jonathansick](https://github.com/jonathansick)! - Use local turbo via pnpm in Dockerfile

  The Dockerfile now uses `pnpm dlx turbo@2.6.0` instead of a globally installed turbo package. This:

  - Removes the `npm install -g turbo` step from the base image
  - Uses the exact turbo version (2.6.0) consistently via pnpm dlx
  - Copies the `scripts/` directory to ensure `turbo-wrapper.js` is available for remote caching
  - Aligns Docker builds with the local development workflow that uses pnpm scripts

  This change makes the Docker build process more consistent with local development and reduces the base image size.

- [#270](https://github.com/lsst-sqre/squareone/pull/270) [`26789ea`](https://github.com/lsst-sqre/squareone/commit/26789eab22b0d0697236a9f085be71df8f2f83a5) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump eslint-config-next from 15.5.2 to 15.5.6

- [#273](https://github.com/lsst-sqre/squareone/pull/273) [`28644d0`](https://github.com/lsst-sqre/squareone/commit/28644d0cbab26003fe1e3a6fe856337f09d7627f) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump eslint-config-turbo from 2.5.6 to 2.6.1

- [#279](https://github.com/lsst-sqre/squareone/pull/279) [`fc4e806`](https://github.com/lsst-sqre/squareone/commit/fc4e806547d421d672e0e78412dc3d4a6bb0b903) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump eslint-plugin-storybook from 10.0.6 to 10.0.7

- [#281](https://github.com/lsst-sqre/squareone/pull/281) [`a79fd1f`](https://github.com/lsst-sqre/squareone/commit/a79fd1f4819a9e53e242f493c5958c43ea31a554) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump formik from 2.4.6 to 2.4.9

- [#260](https://github.com/lsst-sqre/squareone/pull/260) [`3c86dc3`](https://github.com/lsst-sqre/squareone/commit/3c86dc35372aa806c90e47ad324d1fa7bee3ac47) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump lightningcss-cli from 1.30.1 to 1.30.2

- [#260](https://github.com/lsst-sqre/squareone/pull/260) [`3c86dc3`](https://github.com/lsst-sqre/squareone/commit/3c86dc35372aa806c90e47ad324d1fa7bee3ac47) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump lightningcss from 1.30.1 to 1.30.2

- [#265](https://github.com/lsst-sqre/squareone/pull/265) [`02a9457`](https://github.com/lsst-sqre/squareone/commit/02a945743223dbca902d5c4558ce822a18bd3ff1) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump msw from 2.12.0 to 2.12.1

- [#294](https://github.com/lsst-sqre/squareone/pull/294) [`a88c2b0`](https://github.com/lsst-sqre/squareone/commit/a88c2b022f2f02c2de8f32f55e09fdc2b69462bd) Thanks [@jonathansick](https://github.com/jonathansick)! - Enable "next" image tag for changeset release previews

  The CI workflow now builds and pushes Docker images with a special "next" tag when the `changeset-release/main` branch is updated. This allows developers and managers to preview the next version before merging the "Version Packages" PR.

  Previously, the workflow would only build images for the changeset-release branch without pushing them to the registry. Now:

  - Images are pushed to `ghcr.io` with both the branch-derived tag and the "next" tag
  - The "next" tag can be used to deploy and test the upcoming version in staging environments
  - Other changeset-release branches (non-main) remain build-only

  This improves the release preview workflow by making pre-release images easily accessible via a stable tag name.

- [#270](https://github.com/lsst-sqre/squareone/pull/270) [`26789ea`](https://github.com/lsst-sqre/squareone/commit/26789eab22b0d0697236a9f085be71df8f2f83a5) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump next-plausible from 3.12.4 to 3.12.5

- [#270](https://github.com/lsst-sqre/squareone/pull/270) [`26789ea`](https://github.com/lsst-sqre/squareone/commit/26789eab22b0d0697236a9f085be71df8f2f83a5) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump next-themes from 0.2.1 to 0.4.6

- [#270](https://github.com/lsst-sqre/squareone/pull/270) [`26789ea`](https://github.com/lsst-sqre/squareone/commit/26789eab22b0d0697236a9f085be71df8f2f83a5) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump next from 15.5.2 to 15.5.6

- [#291](https://github.com/lsst-sqre/squareone/pull/291) [`5027c65`](https://github.com/lsst-sqre/squareone/commit/5027c650d8e64ee73c98dc840d6aed18bd1f6e97) Thanks [@jonathansick](https://github.com/jonathansick)! - Bump playwright from 1.55.0 to 1.56.1

- [#252](https://github.com/lsst-sqre/squareone/pull/252) [`4fa4584`](https://github.com/lsst-sqre/squareone/commit/4fa45848df9497ef6012b961596684481f2a5445) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump react-dom from 19.1.1 to 19.2.0

- [#264](https://github.com/lsst-sqre/squareone/pull/264) [`a266241`](https://github.com/lsst-sqre/squareone/commit/a266241e6b7e4ed3f3e8b87531440f6015306e13) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump react-hook-form from 7.62.0 to 7.66.0

- [#252](https://github.com/lsst-sqre/squareone/pull/252) [`4fa4584`](https://github.com/lsst-sqre/squareone/commit/4fa45848df9497ef6012b961596684481f2a5445) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump react from 19.1.1 to 19.2.0

- [#250](https://github.com/lsst-sqre/squareone/pull/250) [`eff9f7a`](https://github.com/lsst-sqre/squareone/commit/eff9f7a9716cdf974372f74f338a81f86f98f75c) Thanks [@jonathansick](https://github.com/jonathansick)! - Align dependency versions across packages to prepare for Dependabot groups

  - Update eslint-config-next from 12.2.4 to 15.5.0 in eslint-config package
  - Standardize eslint to 8.46.0 across squared and squareone packages
  - Update swr from 2.2.1 to 2.3.6 in squared package
  - Update @fortawesome/react-fontawesome from 0.2.0 to 0.2.2 in squareone package

  These version alignments eliminate inconsistencies that could cause conflicts when Dependabot groups are enabled for coordinated dependency updates.

- [#269](https://github.com/lsst-sqre/squareone/pull/269) [`c2de825`](https://github.com/lsst-sqre/squareone/commit/c2de825b768357572e37f6c8396bde57fdc11430) Thanks [@jonathansick](https://github.com/jonathansick)! - Upgrade to Storybook 10.0.6

  - Migrated both squared and squareone Storybook configurations to Storybook 10.0.6
  - Updated all Storybook addons and dependencies to v10
  - Applied ESM migration with standardized `import.meta.resolve()` for addon resolution
  - Added a11y testing configuration with 'todo' mode (shows violations without failing CI)
  - Improved vitest integration with a11y addon annotations in squared package

- [#279](https://github.com/lsst-sqre/squareone/pull/279) [`fc4e806`](https://github.com/lsst-sqre/squareone/commit/fc4e806547d421d672e0e78412dc3d4a6bb0b903) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump storybook from 10.0.6 to 10.0.7

- [#273](https://github.com/lsst-sqre/squareone/pull/273) [`28644d0`](https://github.com/lsst-sqre/squareone/commit/28644d0cbab26003fe1e3a6fe856337f09d7627f) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump turbo from 2.6.0 to 2.6.1

- [#287](https://github.com/lsst-sqre/squareone/pull/287) [`b145d65`](https://github.com/lsst-sqre/squareone/commit/b145d65bb77ee135c6c238f2c977c93c22424086) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump typescript from 5.9.2 to 5.9.3

- [#246](https://github.com/lsst-sqre/squareone/pull/246) [`33f3a82`](https://github.com/lsst-sqre/squareone/commit/33f3a82cfee7d1dfd1c4a1eef3b1a399e060ffec) Thanks [@jonathansick](https://github.com/jonathansick)! - Update Turborepo from 2.5.6 to 2.6.0

  This infrastructure update brings the latest improvements and bug fixes from Turborepo 2.6.0. Updated packages:

  - `turbo` from 2.5.6 to 2.6.0
  - `@turbo/gen` from 1.13.4 to 2.6.0

  The global turbo installation has been removed as it's not needed for this monorepo workflow - all commands use the local installation via `turbo-wrapper.js`.

- [#246](https://github.com/lsst-sqre/squareone/pull/246) [`8ddc6f3`](https://github.com/lsst-sqre/squareone/commit/8ddc6f38fc9afc9dc041b216514333db1ff4a760) Thanks [@jonathansick](https://github.com/jonathansick)! - Update pnpm from 10.12.1 to 10.20.0

  This infrastructure update improves package management performance and includes the latest bug fixes and security patches. The pnpm version is managed via corepack and specified in the root package.json.

- Updated dependencies [[`5027c65`](https://github.com/lsst-sqre/squareone/commit/5027c650d8e64ee73c98dc840d6aed18bd1f6e97), [`eff9f7a`](https://github.com/lsst-sqre/squareone/commit/eff9f7a9716cdf974372f74f338a81f86f98f75c), [`c2de825`](https://github.com/lsst-sqre/squareone/commit/c2de825b768357572e37f6c8396bde57fdc11430)]:
  - @lsst-sqre/squared@0.11.0

## 0.28.3

### Patch Changes

- [#247](https://github.com/lsst-sqre/squareone/pull/247) [`868aaeca5ce61b31cf099c132ae36cd3a70f0f82`](https://github.com/lsst-sqre/squareone/commit/868aaeca5ce61b31cf099c132ae36cd3a70f0f82) Thanks [@jonathansick](https://github.com/jonathansick)! - Filter available scopes in token creation form based on user's authentication token

  The token creation form now filters the available scopes to only show scopes that the user's current authentication token possesses. This prevents users from attempting to create tokens with scopes they don't have access to, providing a better user experience and clearer security boundaries. Changes:

  - Modified `/settings/tokens/new` page to filter `loginInfo.config.scopes` by `loginInfo.scopes`
  - Updated NewTokenPage Storybook story to match implementation and added a new `LimitedScopes` story demonstrating the filtering behavior

## 0.28.2

### Patch Changes

- Updated dependencies [[`3e4a8fb612ac14d0f1ec214ed09be4a567b6b16a`](https://github.com/lsst-sqre/squareone/commit/3e4a8fb612ac14d0f1ec214ed09be4a567b6b16a)]:
  - @lsst-sqre/squared@0.10.2

## 0.28.1

### Patch Changes

- [#242](https://github.com/lsst-sqre/squareone/pull/242) [`5641bc3b4b3e704d0cc489b3db909ee0b43fe317`](https://github.com/lsst-sqre/squareone/commit/5641bc3b4b3e704d0cc489b3db909ee0b43fe317) Thanks [@jonathansick](https://github.com/jonathansick)! - Improve dark mode accessibility and color system

  Enhanced dark mode support across components with improved text contrast for better accessibility:

  - Fixed button text visibility in dark theme (secondary buttons)
  - Fixed ClipboardButton success text contrast
  - Fixed DateTimePicker calendar hover states and year input backgrounds
  - Fixed TokenHistory hover text contrast
  - Improved token key text contrast in TokenDetailsView
  - Enhanced footer and general link contrast with blue-300 color
  - Adapted dropdown shadows for better dark mode visibility
  - Consolidated navigation menu viewport styling

  Added complete color ramps to design tokens:

  - Added missing primary color shades (primary-300, primary-400, primary-600, primary-700)
  - Added complete gray color scale (gray-100 through gray-900)
  - Added text-light token for improved light text on dark backgrounds

  These changes ensure WCAG AA compliance for text contrast in both light and dark themes.

- [#242](https://github.com/lsst-sqre/squareone/pull/242) [`5641bc3b4b3e704d0cc489b3db909ee0b43fe317`](https://github.com/lsst-sqre/squareone/commit/5641bc3b4b3e704d0cc489b3db909ee0b43fe317) Thanks [@jonathansick](https://github.com/jonathansick)! - Fix sidebar layout footer positioning

  Corrected footer positioning issues in SidebarLayout component to ensure the footer properly anchors to the bottom of the layout in all viewport sizes.

- [#242](https://github.com/lsst-sqre/squareone/pull/242) [`5641bc3b4b3e704d0cc489b3db909ee0b43fe317`](https://github.com/lsst-sqre/squareone/commit/5641bc3b4b3e704d0cc489b3db909ee0b43fe317) Thanks [@jonathansick](https://github.com/jonathansick)! - Add dark theme support to Storybook

  Added dark theme background support to both squareone and squared Storybook configurations, enabling proper testing and development of components in dark mode. This includes setting up the appropriate CSS custom properties for dark theme backgrounds in Storybook preview environments.

- [#242](https://github.com/lsst-sqre/squareone/pull/242) [`5641bc3b4b3e704d0cc489b3db909ee0b43fe317`](https://github.com/lsst-sqre/squareone/commit/5641bc3b4b3e704d0cc489b3db909ee0b43fe317) Thanks [@jonathansick](https://github.com/jonathansick)! - Fix TokenForm scope selector layout and focus behavior

  Replaced CSS columns with CSS Grid layout in TokenForm's ScopeSelector to fix focus ring fragmentation issues. The Grid layout provides better control over item positioning and prevents focus rings from being split across column breaks, improving keyboard navigation accessibility.

- Updated dependencies [[`5641bc3b4b3e704d0cc489b3db909ee0b43fe317`](https://github.com/lsst-sqre/squareone/commit/5641bc3b4b3e704d0cc489b3db909ee0b43fe317), [`5641bc3b4b3e704d0cc489b3db909ee0b43fe317`](https://github.com/lsst-sqre/squareone/commit/5641bc3b4b3e704d0cc489b3db909ee0b43fe317), [`5641bc3b4b3e704d0cc489b3db909ee0b43fe317`](https://github.com/lsst-sqre/squareone/commit/5641bc3b4b3e704d0cc489b3db909ee0b43fe317)]:
  - @lsst-sqre/squared@0.10.1
  - @lsst-sqre/rubin-style-dictionary@0.7.0
  - @lsst-sqre/global-css@0.2.4

## 0.28.0

### Minor Changes

- [#237](https://github.com/lsst-sqre/squareone/pull/237) [`af2ef1a46ed362af3aed65e4f212ec0f4d556cd8`](https://github.com/lsst-sqre/squareone/commit/af2ef1a46ed362af3aed65e4f212ec0f4d556cd8) Thanks [@jonathansick](https://github.com/jonathansick)! - Add MDX content support to Account settings page

  The Account settings page (`/settings`) now uses MDX for its content instead of hardcoded placeholder text. This enables deployments to customize account management instructions and external links via ConfigMaps.

  Key changes:

  - Account page loads content from `settings__index.mdx` using the existing MDX content system
  - Includes error handling with fallback content when MDX file is unavailable
  - Default content includes sections for account management, identity providers, and personal information
  - Uses `Lede` and `CtaLink` components for consistent styling
  - Deployments can provide custom MDX files via `mdxDir` configuration to include deployment-specific URLs and instructions for their account management systems (COManage, etc.)

- [#240](https://github.com/lsst-sqre/squareone/pull/240) [`a387930a65aecb397b22c8d275c8d9f31bbfd156`](https://github.com/lsst-sqre/squareone/commit/a387930a65aecb397b22c8d275c8d9f31bbfd156) Thanks [@jonathansick](https://github.com/jonathansick)! - Add Quotas page for viewing user resource limits

  A new Quotas page is now available at `/settings/quotas` that displays user quota allocations from Gafaelfawr for notebook servers, API rate limits, and TAP concurrent query limits.

  **New features:**

  - **QuotasView component**: Displays quota information organized into three conditional sections:
    - Notebooks section: Shows CPU cores, memory (GB), and spawning status (only displayed when disabled)
    - Rate limits section: Shows API request quotas per service in a 15-minute window
    - Concurrent queries section: Shows TAP database query limits per service
  - **Settings navigation**: Added "Quotas" link to the settings sidebar between "Access tokens" and "Sessions"
  - **Deep linking**: Each section has an anchor tag for direct linking (`#notebook`, `#rate-limit`, `#tap`)
  - **Empty states**: Sections are omitted when no data is available; "Not configured" message shown if entire quota object is missing

- [#228](https://github.com/lsst-sqre/squareone/pull/228) [`f5ec250ce28a0f2185aadd916608161f830318bb`](https://github.com/lsst-sqre/squareone/commit/f5ec250ce28a0f2185aadd916608161f830318bb) Thanks [@jonathansick](https://github.com/jonathansick)! - Add session tokens management pages

  Implements a new `/settings/sessions` section for viewing and managing web sessions, notebook sessions, and internal tokens. This feature provides users with a unified interface to monitor and control their active sessions across the platform.

  New pages:

  - **`/settings/sessions`** main page: Tab-based UI using the new Tabs component for type-based filtering with URL state management. `?type=` query parameter persists selected tab.
  - **`/settings/sessions/history`** page: Displays change history for sessions with tab-based navigation and filter persistence.
  - **`/settings/sessions/[id]`** details page: Shows detailed information for individual session tokens with edit/delete capabilities.

  New components:

  - **SessionTokensView component**: Displays tokens by type (web sessions, notebook sessions, internal tokens) with filtering, loading states, and error handling
  - **SessionTokenItem component**: Individual token card showing metadata (creation date, expiration, host), with delete functionality

### Patch Changes

- [#237](https://github.com/lsst-sqre/squareone/pull/237) [`d1a05ef7e32c9a20f38eeb7e36a384aeea21c69e`](https://github.com/lsst-sqre/squareone/commit/d1a05ef7e32c9a20f38eeb7e36a384aeea21c69e) Thanks [@jonathansick](https://github.com/jonathansick)! - Simplify user menu to show only Settings and Log out

  The user menu has been streamlined to display only two essential items:

  - **Settings** - Links to `/settings` page for all account and token management
  - **Log out** - Logs user out with proper redirect handling

  This change removes the conditional external "Account settings" link and consolidates the "Access tokens" link into a general "Settings" link. All settings pages remain accessible through the sidebar navigation at `/settings`, including:

  - Account settings (`/settings`)
  - Access tokens (`/settings/tokens`)
  - Sessions (`/settings/sessions`)

  This simplification improves the user experience by reducing menu clutter while maintaining full access to all functionality through the settings section.

- [#241](https://github.com/lsst-sqre/squareone/pull/241) [`7b013336c51bc891a4470a90a01bbcb58528fdaf`](https://github.com/lsst-sqre/squareone/commit/7b013336c51bc891a4470a90a01bbcb58528fdaf) Thanks [@jonathansick](https://github.com/jonathansick)! - Fix token creation error display for validation errors

  Resolved Sentry [SQUAREONE-26](https://rubin-observatory.sentry.io/issues/6981134766/events/1d39710f9f6e4fa1b0aa581ab120226a/): Fixed a crash that occurred when the Gafaelfawr API returned Pydantic validation errors during token creation. Previously, validation error objects were rendered directly in React, causing "Objects are not valid as a React child" errors.

- Updated dependencies [[`1d8161aa169c159762e28b0e3c1afaea5514ef15`](https://github.com/lsst-sqre/squareone/commit/1d8161aa169c159762e28b0e3c1afaea5514ef15), [`0e49cf80e8be37ffca6e7897ba07aa91881e7be3`](https://github.com/lsst-sqre/squareone/commit/0e49cf80e8be37ffca6e7897ba07aa91881e7be3), [`bf0a8e50a321874abe551ad148255b7546680f31`](https://github.com/lsst-sqre/squareone/commit/bf0a8e50a321874abe551ad148255b7546680f31)]:
  - @lsst-sqre/squared@0.10.0

## 0.27.0

### Minor Changes

- [#225](https://github.com/lsst-sqre/squareone/pull/225) [`1cc6934203efa93b02d6d48a2ac10d72d40bd87a`](https://github.com/lsst-sqre/squareone/commit/1cc6934203efa93b02d6d48a2ac10d72d40bd87a) Thanks [@jonathansick](https://github.com/jonathansick)! - Publish arm64 in addition to amd64 platform Docker images

  We now use https://github.com/lsst-sqre/multiplatform-build-and-push to generate amd64 and arm64 images for Squareone in parallel. This is packaged in our own reusable workflow at `.github/workflows/build-squareone.yaml` for use in CI and release workflow contexts.

## 0.26.1

### Patch Changes

- [#223](https://github.com/lsst-sqre/squareone/pull/223) [`7df569fdb5075cb6882444c53f09fcf1bc094d04`](https://github.com/lsst-sqre/squareone/commit/7df569fdb5075cb6882444c53f09fcf1bc094d04) Thanks [@jonathansick](https://github.com/jonathansick)! - Fix docker-release workflow for missing pnpm setup

  pnpm is now required to be present for the docker-release workflow because the root package.json specifies `pnpm` as the packageManager.

## 0.26.0

### Minor Changes

- [#205](https://github.com/lsst-sqre/squareone/pull/205) [`362b05ea70a859f982c01fd129328d126816dfba`](https://github.com/lsst-sqre/squareone/commit/362b05ea70a859f982c01fd129328d126816dfba) Thanks [@jonathansick](https://github.com/jonathansick)! - Adopted @storybook/addon-vitest for improved testing performance and browser-based testing

  - Run `pnpm test-storybook` to execute Storybook tests using Vitest

- [#208](https://github.com/lsst-sqre/squareone/pull/208) [`f6c8b474823fa07ed0940205858cd209bf67f2a6`](https://github.com/lsst-sqre/squareone/commit/f6c8b474823fa07ed0940205858cd209bf67f2a6) Thanks [@jonathansick](https://github.com/jonathansick)! - Fixed hydration mis-match warnings with the UserMenu

- [#208](https://github.com/lsst-sqre/squareone/pull/208) [`f6c8b474823fa07ed0940205858cd209bf67f2a6`](https://github.com/lsst-sqre/squareone/commit/f6c8b474823fa07ed0940205858cd209bf67f2a6) Thanks [@jonathansick](https://github.com/jonathansick)! - Add comprehensive sidebar layout system and settings pages

  - **New sidebar navigation page layout::**

    - `SidebarLayout`: Responsive layout component with mobile-first design, CSS Grid on desktop, and flexbox on mobile
    - `MobileMenuToggle`: Hamburger menu component with accessibility features and smooth animations
    - `Sidebar`: Navigation sidebar with sticky positioning and structured navigation sections
    - `SidebarNavItem`: Individual navigation items with hover, active, and focus states
    - `SidebarNavSection`: Grouped navigation with optional section labels

  - **Settings pages implementation:**
    - `SettingsLayout`: Settings-specific layout using the sidebar system with dynamic navigation
    - Pages: Account (`/settings/`), and Access Tokens (`/settings/tokens`)
    - Complete server-side rendering with proper `getServerSideProps` implementation

- [#210](https://github.com/lsst-sqre/squareone/pull/210) [`98a4d6560c08a72ba52be6d9e8017e89f7df2cbb`](https://github.com/lsst-sqre/squareone/commit/98a4d6560c08a72ba52be6d9e8017e89f7df2cbb) Thanks [@jonathansick](https://github.com/jonathansick)! - Configure Next.js to transpile squared package

  Added the @lsst-sqre/squared package to Next.js transpilePackages configuration to support the new build system that exports TypeScript source directly.

- [#220](https://github.com/lsst-sqre/squareone/pull/220) [`43a98d2009568d1b1b4f7d2fa2c641fcb6c18374`](https://github.com/lsst-sqre/squareone/commit/43a98d2009568d1b1b4f7d2fa2c641fcb6c18374) Thanks [@jonathansick](https://github.com/jonathansick)! - Add comprehensive token change history viewing

  Implements a complete token change history system that allows users to view the full audit trail of changes to their Gafaelfawr access tokens:

  **New Components:**

  - `TokenHistoryView` - Main view with filters, summary stats, and paginated history list
  - `TokenHistoryFilters` - Date range and event type filtering with URL state persistence
  - `TokenHistoryList` - Infinite scroll pagination for history entries
  - `TokenHistoryItem` - Individual change entry display with action-specific formatting
  - `TokenHistoryDetails` - Detailed change information with before/after comparisons
  - `TokenHistorySummary` - Statistics panel showing total changes, first/last activity
  - `TokenScopeBadge` - Visual badges for token scopes
  - `TokenScopeChangeBadge` - Diff display for scope modifications (added/removed)

  **New Hooks:**

  - `useTokenChangeHistory` - SWR-based infinite pagination for change history API
  - `useTokenHistoryFilters` - URL-based state management for filters
  - `useTokenDetails` - Fetch individual token details from Gafaelfawr API

  **New Pages:**

  - `/settings/tokens/history` - Global token change history for all user tokens
  - `/settings/tokens/[id]` - Individual token details with dedicated history view

  **Features:**

  - Infinite scroll pagination with "Load more" button
  - Date range filtering with DateTimePicker integration
  - Event type filtering (creation, revocation, expiration, scope changes, etc.)
  - URL-based filter state (shareable/bookmarkable filtered views)
  - Local timezone support with ISO 8601 format for all timestamps
  - Graceful handling of deleted tokens (shows history even when token no longer exists)
  - Responsive design with proper loading and error states
  - Comprehensive test coverage for all components and hooks

  This feature provides complete visibility into token lifecycle events, helping users understand token usage patterns and security-relevant changes.

- [#216](https://github.com/lsst-sqre/squareone/pull/216) [`7238f2ede9e3c1838311bea84d2c3c065be2ad13`](https://github.com/lsst-sqre/squareone/commit/7238f2ede9e3c1838311bea84d2c3c065be2ad13) Thanks [@jonathansick](https://github.com/jonathansick)! - Add comprehensive token creation workflow

  Implements a full-featured token creation system including:

  - New `/settings/tokens/new` page with form interface
  - Token name validation to prevent duplicates
  - Scope selection with configurable available scopes
  - Flexible expiration options (preset durations and custom dates)
  - Query parameter support for pre-filling form values from URL templates
  - Integration with Gafaelfawr token API for token creation
  - Success modal displaying newly created tokens with copy functionality
  - Enhanced navigation with "Access Tokens" link in settings

  This feature enables users to create personal access tokens with appropriate scopes and expiration settings through a guided interface.

- [#220](https://github.com/lsst-sqre/squareone/pull/220) [`43a98d2009568d1b1b4f7d2fa2c641fcb6c18374`](https://github.com/lsst-sqre/squareone/commit/43a98d2009568d1b1b4f7d2fa2c641fcb6c18374) Thanks [@jonathansick](https://github.com/jonathansick)! - Add token details page and enhance token management UI

  **New Features:**

  - Individual token details page at `/settings/tokens/[id]` showing comprehensive token information
  - `TokenDetailsView` component with metadata display (scopes, creation date, expiration, parent info)
  - Clickable token IDs throughout the UI that link to token details pages
  - "View history" button on main tokens page for quick access to change history
  - Standalone `TokenDate` component for consistent date/time formatting across views

  **Improvements:**

  - Removed confusing "Last used" date displays (data reliability issues)
  - Fixed token created date incorrectly showing as "Expired"
  - Better visual hierarchy in token listings with clickable elements
  - Consistent ISO 8601 timestamp display with relative time formatting
  - Proper handling of undefined/null token fields from API
  - Integration with token history viewing workflow

  **Components:**

  - `TokenDetailsView` - Full token information display with action buttons
  - `TokenDate` - Reusable date formatting component with semantic HTML time elements
  - Enhanced `AccessTokenItem` with clickable token ID links
  - Date formatter utilities for consistent timestamp handling

  This update improves the token management experience by providing dedicated detail views and clearer navigation between token information and change history.

- [#217](https://github.com/lsst-sqre/squareone/pull/217) [`8c5de054db869e7d02942e6c23ceaccab4f260bc`](https://github.com/lsst-sqre/squareone/commit/8c5de054db869e7d02942e6c23ceaccab4f260bc) Thanks [@jonathansick](https://github.com/jonathansick)! - Add token viewing and deletion functionality

  Implements comprehensive token management capabilities including:

  - New AccessTokensView component displaying user's existing tokens
  - AccessTokenItem component with semantic HTML time elements for dates
  - Token deletion workflow with confirmation modal
  - useDeleteToken hook for API integration with Gafaelfawr
  - Date formatting utilities with relative time display
  - Integration into `/settings/tokens` page alongside token creation
  - Proper handling of undefined/null token fields from API

  Users can now view their existing access tokens, see expiration and last-used dates, and delete tokens through a confirmation workflow. The interface provides clear visual feedback and follows the application's design system.

### Patch Changes

- Updated dependencies [[`98a4d6560c08a72ba52be6d9e8017e89f7df2cbb`](https://github.com/lsst-sqre/squareone/commit/98a4d6560c08a72ba52be6d9e8017e89f7df2cbb), [`9b6312854eee408a687b8c77978833032773934e`](https://github.com/lsst-sqre/squareone/commit/9b6312854eee408a687b8c77978833032773934e), [`024b11f8653bb1ade38240f890d8fbbb02aa0841`](https://github.com/lsst-sqre/squareone/commit/024b11f8653bb1ade38240f890d8fbbb02aa0841), [`7238f2ede9e3c1838311bea84d2c3c065be2ad13`](https://github.com/lsst-sqre/squareone/commit/7238f2ede9e3c1838311bea84d2c3c065be2ad13), [`0baaffd667f8d53aeb2963f36371415516b2c0ff`](https://github.com/lsst-sqre/squareone/commit/0baaffd667f8d53aeb2963f36371415516b2c0ff), [`98a4d6560c08a72ba52be6d9e8017e89f7df2cbb`](https://github.com/lsst-sqre/squareone/commit/98a4d6560c08a72ba52be6d9e8017e89f7df2cbb), [`c85b08254b7bc14688b9f889541962a0a0d511b4`](https://github.com/lsst-sqre/squareone/commit/c85b08254b7bc14688b9f889541962a0a0d511b4), [`4bdb71382f3c5a935a9309bd5e5cc32c8e2210e5`](https://github.com/lsst-sqre/squareone/commit/4bdb71382f3c5a935a9309bd5e5cc32c8e2210e5), [`362b05ea70a859f982c01fd129328d126816dfba`](https://github.com/lsst-sqre/squareone/commit/362b05ea70a859f982c01fd129328d126816dfba), [`7238f2ede9e3c1838311bea84d2c3c065be2ad13`](https://github.com/lsst-sqre/squareone/commit/7238f2ede9e3c1838311bea84d2c3c065be2ad13), [`514c4e752c0e6f3c35b58781d6584edd22de366a`](https://github.com/lsst-sqre/squareone/commit/514c4e752c0e6f3c35b58781d6584edd22de366a), [`5de611d8d5a4ebf5677241982d6932e5e2aa77d1`](https://github.com/lsst-sqre/squareone/commit/5de611d8d5a4ebf5677241982d6932e5e2aa77d1), [`3396e84b11d375679f9e93e12367e9b32c865cfd`](https://github.com/lsst-sqre/squareone/commit/3396e84b11d375679f9e93e12367e9b32c865cfd), [`a9e269c52e9259afd8657ca0c784b1aa966f0b27`](https://github.com/lsst-sqre/squareone/commit/a9e269c52e9259afd8657ca0c784b1aa966f0b27), [`98a4d6560c08a72ba52be6d9e8017e89f7df2cbb`](https://github.com/lsst-sqre/squareone/commit/98a4d6560c08a72ba52be6d9e8017e89f7df2cbb), [`e28bd8c294249c99d12af40d36fc8bd93cc9b9e4`](https://github.com/lsst-sqre/squareone/commit/e28bd8c294249c99d12af40d36fc8bd93cc9b9e4), [`c85b08254b7bc14688b9f889541962a0a0d511b4`](https://github.com/lsst-sqre/squareone/commit/c85b08254b7bc14688b9f889541962a0a0d511b4)]:
  - @lsst-sqre/squared@0.9.0
  - @lsst-sqre/rubin-style-dictionary@0.6.0
  - @lsst-sqre/global-css@0.2.3

## 0.25.0

### Minor Changes

- [#200](https://github.com/lsst-sqre/squareone/pull/200) [`279dbcb6352839f434a729cccdd9d12f74cf7eac`](https://github.com/lsst-sqre/squareone/commit/279dbcb6352839f434a729cccdd9d12f74cf7eac) Thanks [@jonathansick](https://github.com/jonathansick)! - Upgrade Next.js to version 15.5.0

  This is a major version upgrade from Next.js 14.x to 15.5.0, which includes:

  - New App Router improvements and features (although Squareone remains on the pages router)
  - Breaking changes in build system and runtime behavior (turbopack)
  - Updated instrumentation configuration
  - Performance improvements

  This upgrade may require configuration updates in consuming applications.

- [#200](https://github.com/lsst-sqre/squareone/pull/200) [`279dbcb6352839f434a729cccdd9d12f74cf7eac`](https://github.com/lsst-sqre/squareone/commit/279dbcb6352839f434a729cccdd9d12f74cf7eac) Thanks [@jonathansick](https://github.com/jonathansick)! - Upgrade Node.js to version 22.13.0 LTS

  Updated the Node.js runtime requirement from 18.x to 22.x LTS, which includes:

  - Latest LTS stability and security improvements
  - Updated build toolchain and CI environment
  - Improved performance and new language features

  This change updates the development environment and deployment requirements.

- [#200](https://github.com/lsst-sqre/squareone/pull/200) [`279dbcb6352839f434a729cccdd9d12f74cf7eac`](https://github.com/lsst-sqre/squareone/commit/279dbcb6352839f434a729cccdd9d12f74cf7eac) Thanks [@jonathansick](https://github.com/jonathansick)! - Upgrade React to version 19.1.1

  This is a major version upgrade from React 18.x to React 19.1.1, which includes:

  - New React 19 features and improvements
  - Updated TypeScript types for React 19
  - Breaking changes that may affect consumers

  This upgrade requires peer dependency updates in consuming applications.

- [#200](https://github.com/lsst-sqre/squareone/pull/200) [`279dbcb6352839f434a729cccdd9d12f74cf7eac`](https://github.com/lsst-sqre/squareone/commit/279dbcb6352839f434a729cccdd9d12f74cf7eac) Thanks [@jonathansick](https://github.com/jonathansick)! - Upgrade Storybook to version 9.1.3

  This is a major version upgrade from Storybook 7.x to 9.1.3, which includes:

  - New Storybook 9 features and testing capabilities
  - Updated addon ecosystem and configuration
  - Breaking changes in story format and testing utilities
  - Improved performance and build system
  - Migration from deprecated addons to new alternatives

  This upgrade includes configuration changes and may require story updates in consuming projects.

### Patch Changes

- [#200](https://github.com/lsst-sqre/squareone/pull/200) [`279dbcb6352839f434a729cccdd9d12f74cf7eac`](https://github.com/lsst-sqre/squareone/commit/279dbcb6352839f434a729cccdd9d12f74cf7eac) Thanks [@jonathansick](https://github.com/jonathansick)! - Fix build system and Storybook compatibility issues

  - Fix Turbo build outputs configuration for better caching
  - Add explicit React imports to Storybook files for CI compatibility
  - Fix ESLint compatibility with Turbo 2.5.6
  - Resolve Docker build corepack signature errors
  - Update build timeouts and pass required environment variables

  These changes improve build reliability and resolve compatibility issues in CI environments.

- Updated dependencies [[`279dbcb6352839f434a729cccdd9d12f74cf7eac`](https://github.com/lsst-sqre/squareone/commit/279dbcb6352839f434a729cccdd9d12f74cf7eac), [`279dbcb6352839f434a729cccdd9d12f74cf7eac`](https://github.com/lsst-sqre/squareone/commit/279dbcb6352839f434a729cccdd9d12f74cf7eac), [`279dbcb6352839f434a729cccdd9d12f74cf7eac`](https://github.com/lsst-sqre/squareone/commit/279dbcb6352839f434a729cccdd9d12f74cf7eac), [`279dbcb6352839f434a729cccdd9d12f74cf7eac`](https://github.com/lsst-sqre/squareone/commit/279dbcb6352839f434a729cccdd9d12f74cf7eac), [`279dbcb6352839f434a729cccdd9d12f74cf7eac`](https://github.com/lsst-sqre/squareone/commit/279dbcb6352839f434a729cccdd9d12f74cf7eac), [`279dbcb6352839f434a729cccdd9d12f74cf7eac`](https://github.com/lsst-sqre/squareone/commit/279dbcb6352839f434a729cccdd9d12f74cf7eac)]:
  - @lsst-sqre/squared@0.8.0

## 0.24.0

### Minor Changes

- [#197](https://github.com/lsst-sqre/squareone/pull/197) [`410c0329d2915b61763937977dd9e3a5c7a5e60c`](https://github.com/lsst-sqre/squareone/commit/410c0329d2915b61763937977dd9e3a5c7a5e60c) Thanks [@jonathansick](https://github.com/jonathansick)! - MDX content is now sourced from individual files, rather than as keys in the app configuration. The files are named after the page they correspond to. The MDX content directory is flat, with `__` standing in for a path separator. The directory that MDX is sourced from is configured via the mdxDir field in the configuration YAML.

- [#197](https://github.com/lsst-sqre/squareone/pull/197) [`410c0329d2915b61763937977dd9e3a5c7a5e60c`](https://github.com/lsst-sqre/squareone/commit/410c0329d2915b61763937977dd9e3a5c7a5e60c) Thanks [@jonathansick](https://github.com/jonathansick)! - Replaced next/config and getInitialProps with AppConfigContext that is loaded from getServerSideProps. Individual components can now access configuration from the useAppConfig hook.

  - Moved the client-side Sentry configuration to `_app.tsx` so that it can use the AppConfigContext. Previously it was loaded directly in the `instrumentation-client.js` hook that didn't have access to the app configuration.

- [#197](https://github.com/lsst-sqre/squareone/pull/197) [`c92f852908b16a8b429d9b616dfdcbb759de99ce`](https://github.com/lsst-sqre/squareone/commit/c92f852908b16a8b429d9b616dfdcbb759de99ce) Thanks [@jonathansick](https://github.com/jonathansick)! - Migrated Squareone to Typescript and Next.js 14!

  - Adopted the SWC compiler, replacing Babel, for improved performance and compatibility. This change preserves ES modules.
  - Updated TypeScript target to ES2017 and enabled strict type checking.
  - Updated SWR to v2.3.6.
  - Updated next-mdx-remote to v5.

- [#197](https://github.com/lsst-sqre/squareone/pull/197) [`410c0329d2915b61763937977dd9e3a5c7a5e60c`](https://github.com/lsst-sqre/squareone/commit/410c0329d2915b61763937977dd9e3a5c7a5e60c) Thanks [@jonathansick](https://github.com/jonathansick)! - Resolved server-side rendering (SSR) issues that were exposed by the TypeScript migration and new tree shaking:

  - Improved next-mdx-remote usage by ensuring that the `serialize` function is called from `getServerSideProps`.
  - Improved swr usage by segreagating it into client-side components that are dynamically imported.

### Patch Changes

- Updated dependencies [[`2b7c98f0bd660714e7f0c50635277664723f4fd5`](https://github.com/lsst-sqre/squareone/commit/2b7c98f0bd660714e7f0c50635277664723f4fd5), [`2b7c98f0bd660714e7f0c50635277664723f4fd5`](https://github.com/lsst-sqre/squareone/commit/2b7c98f0bd660714e7f0c50635277664723f4fd5)]:
  - @lsst-sqre/squared@0.7.0

## 0.23.0

### Minor Changes

- [`b41e337e5517caa3332ad78d5ee62fc96d1f13fc`](https://github.com/lsst-sqre/squareone/commit/b41e337e5517caa3332ad78d5ee62fc96d1f13fc) Thanks [@jonathansick](https://github.com/jonathansick)! - Update to Next 13.5

- [`4129cd39404ff5d14cd3716fbd526839f851b50e`](https://github.com/lsst-sqre/squareone/commit/4129cd39404ff5d14cd3716fbd526839f851b50e) Thanks [@jonathansick](https://github.com/jonathansick)! - Migrate components to use transitive props for styled-components.

- [`1d320df1a52dabda5b29f36715a4ab9d5eb92d1f`](https://github.com/lsst-sqre/squareone/commit/1d320df1a52dabda5b29f36715a4ab9d5eb92d1f) Thanks [@jonathansick](https://github.com/jonathansick)! - Update Sentry SDK to v10 and adopt instrumentation.ts configuration.

- [`a833b03b174e7d3e3c07b9bd86fe14fc80d25bcf`](https://github.com/lsst-sqre/squareone/commit/a833b03b174e7d3e3c07b9bd86fe14fc80d25bcf) Thanks [@jonathansick](https://github.com/jonathansick)! - Downgrade to Node 18.18.0 for better compatiblity with Next 12 and 13.

### Patch Changes

- [`fbcd10ea21883f1652dd0839a0573bc235e4edf4`](https://github.com/lsst-sqre/squareone/commit/fbcd10ea21883f1652dd0839a0573bc235e4edf4) Thanks [@jonathansick](https://github.com/jonathansick)! - Fixed the storybook build.

- Updated dependencies [[`b41e337e5517caa3332ad78d5ee62fc96d1f13fc`](https://github.com/lsst-sqre/squareone/commit/b41e337e5517caa3332ad78d5ee62fc96d1f13fc), [`4129cd39404ff5d14cd3716fbd526839f851b50e`](https://github.com/lsst-sqre/squareone/commit/4129cd39404ff5d14cd3716fbd526839f851b50e)]:
  - @lsst-sqre/squared@0.6.0

## 0.22.0

### Minor Changes

- [#192](https://github.com/lsst-sqre/squareone/pull/192) [`50d8d1f6cfef0318cb6c2767ba4feda8e120e348`](https://github.com/lsst-sqre/squareone/commit/50d8d1f6cfef0318cb6c2767ba4feda8e120e348) Thanks [@jonathansick](https://github.com/jonathansick)! - Migrate to React 18.3.1

  - Updated React from 17.0.2 to 18.3.1 across all packages
  - Updated React DOM to 18.3.1 for improved hydration and performance
  - Updated TypeScript types for React 18 compatibility
  - Updated styled-components to v5.3.11 for React 18 support
  - Updated Storybook React dependencies for compatibility

### Patch Changes

- [#192](https://github.com/lsst-sqre/squareone/pull/192) [`4d6a727f17ce694b75cdfae1318cb77d78e40dc7`](https://github.com/lsst-sqre/squareone/commit/4d6a727f17ce694b75cdfae1318cb77d78e40dc7) Thanks [@jonathansick](https://github.com/jonathansick)! - Modernize Dockerfile syntax

- Updated dependencies [[`50d8d1f6cfef0318cb6c2767ba4feda8e120e348`](https://github.com/lsst-sqre/squareone/commit/50d8d1f6cfef0318cb6c2767ba4feda8e120e348)]:
  - @lsst-sqre/squared@0.5.0

## 0.21.1

### Patch Changes

- [#190](https://github.com/lsst-sqre/squareone/pull/190) [`72971e97efef450f755238803ae125876f2021b9`](https://github.com/lsst-sqre/squareone/commit/72971e97efef450f755238803ae125876f2021b9) Thanks [@jonathansick](https://github.com/jonathansick)! - Update Next to 12.3.5

- [#190](https://github.com/lsst-sqre/squareone/pull/190) [`19087e3c5c18d243c0bf7a10da02c3f60127c99e`](https://github.com/lsst-sqre/squareone/commit/19087e3c5c18d243c0bf7a10da02c3f60127c99e) Thanks [@jonathansick](https://github.com/jonathansick)! - Downgraded Sentry SDK from v8 to v7 for compatibility with Next.js 12.3.5.

- [#190](https://github.com/lsst-sqre/squareone/pull/190) [`19087e3c5c18d243c0bf7a10da02c3f60127c99e`](https://github.com/lsst-sqre/squareone/commit/19087e3c5c18d243c0bf7a10da02c3f60127c99e) Thanks [@jonathansick](https://github.com/jonathansick)! - Added filtering in next.config.js to remove deprecated configuration properties that Sentry SDK adds but Next.js 12.3.5 doesn't recognize.

## 0.21.0

### Minor Changes

- [#188](https://github.com/lsst-sqre/squareone/pull/188) [`d24e59837c7c8057b03ea8d42d625e64e6fc5d0e`](https://github.com/lsst-sqre/squareone/commit/d24e59837c7c8057b03ea8d42d625e64e6fc5d0e) Thanks [@jonathansick](https://github.com/jonathansick)! - Add new "notice" and "outage" broadcast banners. This notice category replaces the earlier default ("maintenance") and is orange. Another new category, "outage", takes the red colour. This change is driven by Semaphore at https://github.com/lsst-sqre/semaphore/pull/109

### Patch Changes

- Updated dependencies [[`7a41984e02439cd16a2786196330492197f5c465`](https://github.com/lsst-sqre/squareone/commit/7a41984e02439cd16a2786196330492197f5c465)]:
  - @lsst-sqre/rubin-style-dictionary@0.5.1
  - @lsst-sqre/global-css@0.2.2
  - @lsst-sqre/squared@0.4.2

## 0.20.0

### Minor Changes

- [#186](https://github.com/lsst-sqre/squareone/pull/186) [`1dc078011cb6a1e87fbde6480ebbdf534c5ea9ee`](https://github.com/lsst-sqre/squareone/commit/1dc078011cb6a1e87fbde6480ebbdf534c5ea9ee) Thanks [@jonathansick](https://github.com/jonathansick)! - Adopt horizontal triad logo in header.

- [#186](https://github.com/lsst-sqre/squareone/pull/186) [`55df20028a802a7dcd33b14d599266517c05021a`](https://github.com/lsst-sqre/squareone/commit/55df20028a802a7dcd33b14d599266517c05021a) Thanks [@jonathansick](https://github.com/jonathansick)! - Update pnpm to 10.12.

- [#186](https://github.com/lsst-sqre/squareone/pull/186) [`c1bc9f3e517c5273588b21dd0368411575c6684d`](https://github.com/lsst-sqre/squareone/commit/c1bc9f3e517c5273588b21dd0368411575c6684d) Thanks [@jonathansick](https://github.com/jonathansick)! - Update funding notice text.

- [#186](https://github.com/lsst-sqre/squareone/pull/186) [`755428a010d4355994436b02dfb9a55801438ab7`](https://github.com/lsst-sqre/squareone/commit/755428a010d4355994436b02dfb9a55801438ab7) Thanks [@jonathansick](https://github.com/jonathansick)! - Use configured site name for homepage title.

- [#186](https://github.com/lsst-sqre/squareone/pull/186) [`10153b02ea62674a75b8c33acdff88351e8d2511`](https://github.com/lsst-sqre/squareone/commit/10153b02ea62674a75b8c33acdff88351e8d2511) Thanks [@jonathansick](https://github.com/jonathansick)! - Add a configurable preview badge that links to the roadmap doc.

  The preview badge appears on the homepage below the title. It's presence is configurable with the "showPreview" configuration. The link it follows is also configurable with "previewLink".

- [#186](https://github.com/lsst-sqre/squareone/pull/186) [`13e1fdce47cafe848413d5aa78e51cc767fda365`](https://github.com/lsst-sqre/squareone/commit/13e1fdce47cafe848413d5aa78e51cc767fda365) Thanks [@jonathansick](https://github.com/jonathansick)! - Update to Node 22.16 (current LTS).

### Patch Changes

- [#186](https://github.com/lsst-sqre/squareone/pull/186) [`9b717643a038f3936f520c2f85dfaa2d7ad2b0d3`](https://github.com/lsst-sqre/squareone/commit/9b717643a038f3936f520c2f85dfaa2d7ad2b0d3) Thanks [@jonathansick](https://github.com/jonathansick)! - Update partner logo lineup.

- Updated dependencies [[`9b717643a038f3936f520c2f85dfaa2d7ad2b0d3`](https://github.com/lsst-sqre/squareone/commit/9b717643a038f3936f520c2f85dfaa2d7ad2b0d3), [`1323de7a7e4deb3ada11ebbf650883c70221958f`](https://github.com/lsst-sqre/squareone/commit/1323de7a7e4deb3ada11ebbf650883c70221958f)]:
  - @lsst-sqre/rubin-style-dictionary@0.5.0
  - @lsst-sqre/global-css@0.2.1
  - @lsst-sqre/squared@0.4.1

## 0.19.0

### Minor Changes

- [#183](https://github.com/lsst-sqre/squareone/pull/183) [`a1a6cbe`](https://github.com/lsst-sqre/squareone/commit/a1a6cbeb77af55cc5c7a2c9c09310a565f4db290) Thanks [@jonathansick](https://github.com/jonathansick)! - Times Square now supports date and date-time parameter types.

## 0.18.0

### Minor Changes

- [#179](https://github.com/lsst-sqre/squareone/pull/179) [`92ecf5f`](https://github.com/lsst-sqre/squareone/commit/92ecf5f1b3d4e509552e1cb724cfb8dfd63efa45) Thanks [@jonathansick](https://github.com/jonathansick)! - Add a configurable Apps menu to the header navigation. This menu is for linking for non-aspect applications within the RSP, such as Times Square.

- [#179](https://github.com/lsst-sqre/squareone/pull/179) [`b4b2fdb`](https://github.com/lsst-sqre/squareone/commit/b4b2fdb72ea42adf3142ee53bdb463e9bfebe441) Thanks [@jonathansick](https://github.com/jonathansick)! - Moved auth URLs into Squared as a library. The `getLoginUrl` and `getLogout` URL functions compute the full URLs to the RSP's login and logout endpoints and include the `?rd` query strings to return the user to current and home URL respectively.

- [#179](https://github.com/lsst-sqre/squareone/pull/179) [`6be6b1c`](https://github.com/lsst-sqre/squareone/commit/6be6b1c5229444e293d0d1e84a263c499202934d) Thanks [@jonathansick](https://github.com/jonathansick)! - Reimplement `HeaderNav` using the `PrimaryNavigation` component from Squared. Although the menu looks the same visually, it is now entirely powered by the Radix `NavigationMenu` primitive so that any menu item can be a trigger for a menu rather than a link to another page. The Login / user menu is reimplemented as a menu item rather than with the special GafaelfawrUserMenu component.

### Patch Changes

- Updated dependencies [[`b4b2fdb`](https://github.com/lsst-sqre/squareone/commit/b4b2fdb72ea42adf3142ee53bdb463e9bfebe441), [`77274e7`](https://github.com/lsst-sqre/squareone/commit/77274e7a144158ac267f4b38a1e7dc48cb10f2de)]:
  - @lsst-sqre/squared@0.4.0

## 0.17.0

### Minor Changes

- [#175](https://github.com/lsst-sqre/squareone/pull/175) [`9cadf35`](https://github.com/lsst-sqre/squareone/commit/9cadf358e89410e475222e8a76a9e20056cf6119) Thanks [@jonathansick](https://github.com/jonathansick)! - The Times Square UI now closes its connection to the `/times-square/pages/:page/html/events?<qs>` SSE endpoint once the page instance's execution status is "complete" and the HTML hash is computed. With this change, the Times Square UI reduces its ongoing load on the API and also reduces network usage. The HTML page will still update to the latest version because the iframe component pings the Times Square `pages/:page/htmlstatus?<qs>` endpoint. We may back this off or convert the page update to an opt-in future in the future to further reduce network and API load from the front-end.

## 0.16.0

### Minor Changes

- [#176](https://github.com/lsst-sqre/squareone/pull/176) [`8e5b789`](https://github.com/lsst-sqre/squareone/commit/8e5b789ab0b4c591cca1f42db0e6cf773d8b0ccc) Thanks [@fajpunk](https://github.com/fajpunk)! - Added Sentry instrumentation to the `squareone` app.

  Both the NextJS client (frontend) and server (backend) code are instrumented with the official [Sentry NextJS integration](https://docs.sentry.io/platforms/javascript/guides/nextjs/). The Sentry DSN should be provided in a `SENTRY_DSN` environment variable. If a Sentry DSN is not provided, there will be no changes to app behaviour. If a Sentry DSN is provided, then these things will be sent to Sentry:

  - Any uncaught exceptions and error-level logs
  - Traces for user interaction (according to the sample settings)
  - Session replays for user interaction (according to the sample settings)

  There are new config file options for Sentry configuration:

  - `sentryTracesSampleRate`
  - `sentryReplaysSessionSampleRate`
  - `sentryReplaysOnErrorSampleRate`
  - `sentryDebug`

  There is a new route, `/sentry-example-page` which provides a way to quickly check that the Sentry integration is working.

## 0.15.0

### Minor Changes

- [#173](https://github.com/lsst-sqre/squareone/pull/173) [`c5dac7f`](https://github.com/lsst-sqre/squareone/commit/c5dac7ff7b8846e665918b32a7fdac8193615dfd) Thanks [@jonathansick](https://github.com/jonathansick)! - The Times Square interface now includes a link to its user documentation. The root of the environment-specific rsp.lsst.io site is configured through the new `docsBaseUrl` configuration parameter.

- [#173](https://github.com/lsst-sqre/squareone/pull/173) [`c5dac7f`](https://github.com/lsst-sqre/squareone/commit/c5dac7ff7b8846e665918b32a7fdac8193615dfd) Thanks [@jonathansick](https://github.com/jonathansick)! - Migrated Squareone CSS custom properties / design tokens to global-css from the globals.css file in the Squareone app

  With this change, any app as well as the Squared component library can use CSS custom properties such as the elevations (box-shadows, e.g. `--sqo-elevation-md`) and transitions (`--sqo-transition-basic`) that are included as global CSS custom properties.

### Patch Changes

- Updated dependencies [[`c5dac7f`](https://github.com/lsst-sqre/squareone/commit/c5dac7ff7b8846e665918b32a7fdac8193615dfd), [`c5dac7f`](https://github.com/lsst-sqre/squareone/commit/c5dac7ff7b8846e665918b32a7fdac8193615dfd)]:
  - @lsst-sqre/squared@0.3.0
  - @lsst-sqre/global-css@0.2.0

## 0.14.0

### Minor Changes

- [#171](https://github.com/lsst-sqre/squareone/pull/171) [`55ff9ab`](https://github.com/lsst-sqre/squareone/commit/55ff9ab52dc86c3b47f5ac4ca2fb5fc84d9ff15b) Thanks [@jonathansick](https://github.com/jonathansick)! - Add support for [Plausible](https://plausible.io/) analytics

  In Squareone, set the `plausibleDomain` configuration to the Plausible tracking domain. E.g. data.lsst.cloud for the RSP. To disable Plausible tracking where it isn't supported, set this configuration to `null`.

## 0.13.1

### Patch Changes

- [#169](https://github.com/lsst-sqre/squareone/pull/169) [`c4eeb75`](https://github.com/lsst-sqre/squareone/commit/c4eeb75c85f290165313c2f9a7bc4cd814710a6c) Thanks [@jonathansick](https://github.com/jonathansick)! - Change "Account settings" menu item to title case.

## 0.13.0

### Minor Changes

- [#166](https://github.com/lsst-sqre/squareone/pull/166) [`157d03d`](https://github.com/lsst-sqre/squareone/commit/157d03db4fe3e559dc0071c1a1567200d376e1be) Thanks [@jonathansick](https://github.com/jonathansick)! - Usage of Reach UI is now removed and replaced with Radix UI. The user menu now uses `GafaelfawrUserMenu` from `@lsst-sqre/squared` and is based on Radix UI's Navigation Menu component. It is customized here to work with the Gafaelawr API to show a log in button for the logged out state, and to show the user's menu with a default log out button for the logged in state. Previously we also used Reach UI for showing an accessible validation alert in the Times Square page parameters UI. For now we've dropped this functionality.

### Patch Changes

- Updated dependencies [[`157d03d`](https://github.com/lsst-sqre/squareone/commit/157d03db4fe3e559dc0071c1a1567200d376e1be), [`f403ffd`](https://github.com/lsst-sqre/squareone/commit/f403ffd461983a579614d1ae4aa2c4b42537c294)]:
  - @lsst-sqre/squared@0.2.0

## 0.12.0

### Minor Changes

- [#164](https://github.com/lsst-sqre/squareone/pull/164) [`0574c00`](https://github.com/lsst-sqre/squareone/commit/0574c00b63b49418a35b95379f05e291848d667e) Thanks [@jonathansick](https://github.com/jonathansick)! - Users can now download the Jupyter Notebook (ipynb) file that they are viewing, with the current parameters filled in. This enables further interactive exploration.

- [#164](https://github.com/lsst-sqre/squareone/pull/164) [`2adb0af`](https://github.com/lsst-sqre/squareone/commit/2adb0af63bb1a69e59f68a33a1a31bdf30899bb2) Thanks [@jonathansick](https://github.com/jonathansick)! - Times Square notebook pages show a link to the source notebook on GitHub.

## 0.11.0

### Minor Changes

- [#153](https://github.com/lsst-sqre/squareone/pull/153) [`3561d09`](https://github.com/lsst-sqre/squareone/commit/3561d097d0c5cbe508f140f2bcd9041a540832a0) Thanks [@jonathansick](https://github.com/jonathansick)! - Squareone uses a base stylesheet from the @lsst-sqre/global-css package. This reduces the amount of global CSS managed in Squareone itself, and offloads configuring the Rubin Style Dictionary tokens into base CSS elements.

- [#163](https://github.com/lsst-sqre/squareone/pull/163) [`72dd989`](https://github.com/lsst-sqre/squareone/commit/72dd989ad963612204fa92a484a56abfbed4df8a) Thanks [@jonathansick](https://github.com/jonathansick)! - Implement background recomputation for cached Times Square pages. The "Recompute" button submits a request to Times Square's `DELETE /v1/pages/:page/html?{params}` endpoint, which causes a background recomputation of the notebook and re-rendering of the cached HTML.

  The new `TimesSquareHtmlEventsProvider` is a React context provider that provides real-time updates from Times Square about the status of an HTML rendering for a given set of parameters using Times Square's `/v1/pages/:page/html/events/{params}` endpoint. Squareone uses `@microsoft/fetch-event-source` to subscribe to this server-sent events (SSE) endpoint. Using this provider, the UI is able to show new data to the user, including the status of the computation, and once the computation is complete, the date/age of computation and the execution time.

- [#163](https://github.com/lsst-sqre/squareone/pull/163) [`72dd989`](https://github.com/lsst-sqre/squareone/commit/72dd989ad963612204fa92a484a56abfbed4df8a) Thanks [@jonathansick](https://github.com/jonathansick)! - The Times Square "Update" and "Reset" buttons are now disabled when appropriate. The Update button is disabled when the parameter inputs have not been changed relative to their current state. Likewise, the Reset button is disabled when the parameters are unchanged from the current state.

- [#153](https://github.com/lsst-sqre/squareone/pull/153) [`1240924`](https://github.com/lsst-sqre/squareone/commit/124092414c191eb16866304eafd9b6c4d428e2f6) Thanks [@jonathansick](https://github.com/jonathansick)! - Drop the use of normalize.css and instead rely on the base CSS from the global-css package.

- [#163](https://github.com/lsst-sqre/squareone/pull/163) [`72dd989`](https://github.com/lsst-sqre/squareone/commit/72dd989ad963612204fa92a484a56abfbed4df8a) Thanks [@jonathansick](https://github.com/jonathansick)! - New `TimesSquareUrlParametersProvider` component. This React context provides the URL-based state to Times Square components, such as the page being viewed, its notebook parameters values, and the display settings. This change simplifies the structure of the React pages by refactoring all of the URL parsing into a common component. As well, this context eliminates "prop drilling" to provide this URL-based state to all components in the Times Square application.

### Patch Changes

- Updated dependencies [[`b765732`](https://github.com/lsst-sqre/squareone/commit/b765732db52e354026294fce7b5ef7c32d32e553), [`5ee421b`](https://github.com/lsst-sqre/squareone/commit/5ee421bdd8f1c6f922913028ad48284f941189f1), [`9abbebb`](https://github.com/lsst-sqre/squareone/commit/9abbebba02fc1bc27fe2097fbbdb97110a9c93d9), [`30928a5`](https://github.com/lsst-sqre/squareone/commit/30928a5caa5392d7927fd3a2f017d48d77b68c1a), [`30928a5`](https://github.com/lsst-sqre/squareone/commit/30928a5caa5392d7927fd3a2f017d48d77b68c1a)]:
  - @lsst-sqre/squared@0.1.0
  - @lsst-sqre/global-css@0.1.0

## 0.10.3

### Patch Changes

- [#150](https://github.com/lsst-sqre/squareone/pull/150) [`1bcd1a4`](https://github.com/lsst-sqre/squareone/commit/1bcd1a45610f64eeb88ebd4c49572a679b0767a5) Thanks [@jonathansick](https://github.com/jonathansick)! - The squareone Docker image release is now triggered by a GitHub Release being published.

## 0.10.2

### Patch Changes

- [#148](https://github.com/lsst-sqre/squareone/pull/148) [`0e4d392`](https://github.com/lsst-sqre/squareone/commit/0e4d392afafe8437f39af3018ecf47d4a76567a2) Thanks [@jonathansick](https://github.com/jonathansick)! - Tweaks to the release process:

  - Use a custom GITHUB_TOKEN for the changesets/action in order to trigger the Docker release workflow for Squareone.

- Updated dependencies [[`0e4d392`](https://github.com/lsst-sqre/squareone/commit/0e4d392afafe8437f39af3018ecf47d4a76567a2)]:
  - @lsst-sqre/rubin-style-dictionary@0.4.2

## 0.10.1

### Patch Changes

- [#143](https://github.com/lsst-sqre/squareone/pull/143) [`13e6f4c`](https://github.com/lsst-sqre/squareone/commit/13e6f4c4415e913665dd8922c0e079dd0fefe7ba) Thanks [@jonathansick](https://github.com/jonathansick)! - Migrated lsst-sqre/squareone into a turbo-based monorepo. Rubin Style Dictionary is now a package inside the monorepo.
- Migrated to `pnpm` from `npm` for package management.
- Upgrade to Storybook 7.
- Add development set up documentation to the squareone.lsst.io site.

- Updated dependencies [[`13e6f4c`](https://github.com/lsst-sqre/squareone/commit/13e6f4c4415e913665dd8922c0e079dd0fefe7ba)]:
  - @lsst-sqre/rubin-style-dictionary@0.4.1

## 0.10.0 (2023-03-27)

### New features

- Add new pages for the COmanage sign-up flow. The content for these pages is configurable via [MDX](https://mdxjs.com) fields in `squareone.config.yaml`:

  - `verifyEmailPageMdx` for `/enrollment/thanks-for-signing-up`
  - `emailVerifiedPageMdx` for `/enrollment/thanks-for-verifying`
  - `pendingApprovalPageMdx` for `/enrollment/pending-approval`
  - `pendingVerificationPageMdx` for `/enrollment/pending-confirmation`

- Other pages' content are now configurable with MDX:

  - `apiAspectPageMdx` for `/api-aspect`
  - `docsPageMdx` for `/docs`
  - `supportPageMdx` for `/support`

## 0.9.0 (2023-03-01)

### New features

- Display an "Account settings" link in the user menu that goes to the COmanage Registry. This registry URL, which is optional, can be configured in `squareone.config.yaml` with the `coManageRegistryUrl` field.

## 0.8.1 (2022-08-25)

### Bug fixes

- Improved UI for Times pull request preview pages.

### Development changes

- Added additional stories and integration with Chromatic, the hosted Storybook service.

## 0.8.0 (2022-08-18)

### New features

- New pages for Times Square to preview pages in GitHub pull requests at `/times-square/github-pr/:owner/:repo:/:commit` paths.

### Development changes

- Initial integration with Storybook for designing and documenting components within Squareone.

## 0.7.1 (2022-06-26)

### Bug fixes

- Link to DP0.2 documentation.

## 0.7.0 (2022-06-23)

### New features

- Add initial support for [Times Square](https://github.com/lsst-sqre/times-square).
- Update background image for the homepage hero component to a new image by Bruno Quint, taken September 2021.

### Development changes

- Refresh dependencies.

## 0.6.0 (2022-04-14)

### New features

- Informational broadcast messages are now displayed with Rubin's primary teal as the background color (see [lsst-sqre/semaphore#29](https://github.com/lsst-sqre/semaphore/pull/29) for more information).
- Replaced custom fetch hook for the Semaphore broadcast message data with swr, enabling us to automatically refresh broadcast data.
- Updated the component layout in the source code.

## 0.5.0 (2022-04-06)

### New features

- Squareone is cross-published on the GitHub Container Registry at `ghcr.io/lsst-sqre/squareone`.

### Bug fixes

- Fix minor UI issues, including unnecessary scrollbars in the broadcast message disclosures and `Link` usage.
- Remove the note on the documentation page about Generation 3 middleware.

### Development changes

- Upgrade to Next 12 and various upgrades of dependencies and linting tools.
- Upgrade to Node 16.

## 0.4.0 (2021-08-11)

### New features

- Broadcast messages are now sourced through `Semaphore <https://github/lsst-sqre/semaphore>`_, a service that is installed in the science platform and sources messages from GitHub. With this update, messages can also have additional information that is visible if a user clicks on a "Read more" button. This disclosure is powered by `react-a11y-disclosure <https://github.com/KittyGiraudel/react-a11y-disclosure>`_.

- There is a new configuration field, `semaphoreUrl`, to configure the root URL for the Semaphore API service. The `broadcastMarkdown` field is removed.

## 0.3.1 (2021-08-04)

### Bug fixes

- Update funding text.

### Development changes

- Refresh README with status badges and revise text on git hooks.

## 0.3.0 (2021-07-12)

### New features

- Add a broadcastMarkdown configuration field to the public configuration schema. If set, this content is shown in a new BroadcastBanner component on any page. This is a configuration-driven way of displaying notifications to users without requiring code changes. The semaphore application will add further flexibility for pushing notifications in the future.

### Bug fixes

- Fix the name of the GitHub repository for support on the `/support` page.

## 0.2.2 (2021-06-25)

### Bug fixes

- Revised capitalization in the Acceptable Use Policy.

## 0.2.1 (2021-06-24)

### Bug fixes

- Add description on how to use the auth token with TAP clients that rely on basic authentication (username and password).

## 0.2.0 (2021-06-24)

### New features

This release includes many features in preparation for DP0.1:

- New `/docs` page that links to data, service, and software documentation relevant to RSP users.
- New `/api`-aspect page that provides information about how to access the TAP API.
- New `/terms` page that includes the RSP Acceptable Use Policy
- New `/support` page that describes how to get support.

### Bug fixes

- Fix open graph metadata

## 0.1.5 (2021-05-06)

### Bug fixes

- Update funding agency text and logos to the operations era.

## 0.1.4 (2021-05-03)

### Bug fixes

- Fix CSS loading for the UserMenu component by adding the babel styled-components plugin.
- Change the UserMenu component to display the username rather than the user's name, as Gafaelfawr does not guarantee the "name" property is available.
- Switch to Font Source for the Source Sans font (from Google Fonts).
- Remove temporary content from the index page.

## 0.1.3 (2021-04-05)

### Bug fixes

- Fix hero links for Portal and Notebooks
- Enable links in nav bar
- Enable documentation links

## 0.1.2 (2021-04-05)

### Bug fixes

- Fix how the configuration path is computed.

## 0.1.1 (2021-04-05)

### Bug fixes

- This release adds next.config.js to the Docker image.

## 0.1.0 (2021-03-30)

### New features

This is the first development release of Squareone! 🎉
