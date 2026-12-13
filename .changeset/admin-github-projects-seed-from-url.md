---
'squareone': minor
---

Seed the `/admin/github-projects/new` registration form from URL query parameters

- Links can fill in the form with query parameters named after Gafaelfawr's API fields: `repository`, `description`, `requested_by`, `username`, `workflow`, `environment`, `ref`, `scopes` (comma-separated, as on the service-token page), `max_lifetime` (seconds or an ISO 8601 duration), `uid`, `gid` and `groups` (comma-separated `name:id`). For example, `/admin/github-projects/new?repository=lsst-sqre/sqr-120&scopes=exec:linkcheck&workflow=.github/workflows/ci.yaml`.
- `requested_by` replaces the `gafaelfawr:<your username>` prefill, and an empty `requested_by=` clears it.
- A `max_lifetime` matching a preset selects it (`PT30M` and `1800` both select 30 minutes); any other lifetime opens as Custom.
- Values that can't be parsed, such as a non-numeric UID or an unreadable lifetime, are ignored and leave the field at its default, without an error. A scope the form doesn't offer is left out, and the page names it.
