---
"squareone": patch
---

Show the TAP `bytes_processed` quota as "Data scanned" on the quotas page

The "Data scanned" section of the `/settings/quotas` page now lists each TAP service's `bytes_processed` quota from Gafaelfawr rather than its `bytes_billed` quota. A TAP service without a `bytes_processed` quota is listed under "Concurrent queries" only, whatever its `bytes_billed` quota, and the section is hidden when no TAP service has one. The section's title, description, row order, and size formatting are unchanged.
