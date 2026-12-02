---
'squareone': minor
---

Keep a section highlighted in the admin and settings sidebars on its sub-pages

- The sidebar now highlights the item whose link is the longest whole-segment prefix of the current page, rather than only an item that links to the page itself. Pages beneath a sidebar item keep it highlighted: `/admin/oidc-clients/new` and `/admin/oidc-clients/<id>` highlight "OIDC clients", `/admin/notifications/<id>` highlights "User notifications", and `/settings/tokens/new` highlights "Access tokens". Matching is by whole path segments, so `/admin/foobar` never highlights an item linking to `/admin/foo`.
- Section roots such as `/admin` ("Overview") and `/settings` ("Account") stay highlighted only on their own page, because a deeper item is a longer match for every page beneath them.
- The current page's item keeps `aria-current="page"`. An item highlighted because the current page lies beneath it has the same active style, with `aria-current="true"`.
- A sidebar item can now list sub-pages, indented beneath it. They show only while the current page is the item's page or lies beneath it, in the desktop sidebar and the mobile menu alike. When both an item and one of its sub-pages match the current page, only the sub-page (the longer match) is highlighted.
