---
"@lsst-sqre/gafaelfawr-client": minor
---

Keep the TAP `bytes_processed` quota when parsing user info

The vendored `openapi.json` is re-vendored at Gafaelfawr 16.2.0 from data-dev (from 0.1.dev1+g15b55f810). `TapQuota` gained an optional nullable bytes-processed field (`bytes_processed` in responses), alongside `bytes_billed`. The spec also adds the GitHub project and project template endpoints (`/auth/api/v1/github/*`) with their schemas, a `github` token type, and a nullable `github_project_id` field on `TokenInfo` and `TokenChangeHistoryEntry`. The client does not yet model those GitHub additions.

`TapQuotaSchema` now keeps `tap.<service>.bytes_processed`: the most data, in bytes, that the TAP service may process (scan) to produce the user's query results in a 24-hour window. It is optional and nullable, so a Gafaelfawr that does not send it, or sends `null`, still parses. `bytes_billed` is still parsed as before.

`mockUserInfo`'s `qserv` TAP quota now carries a `bytes_processed` quota in place of its `bytes_billed` quota.
