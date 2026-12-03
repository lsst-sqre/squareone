---
'@lsst-sqre/gafaelfawr-client': minor
---

Refetch GitHub project and template queries when a change to one answers 404

- `useUpdateGitHubProject`, `useDeleteGitHubProject`, `useUpdateGitHubProjectTemplate` and `useDeleteGitHubProjectTemplate` now invalidate the cached listings and the project's or template's detail entry when Gafaelfawr answers 404, as they do on success. A 404 means the project or template was deleted elsewhere (or GitHub Actions token exchange is not enabled), so a listing on screen refetches at once and drops the row, or shows why there is none, and a detail page on screen refetches into its not-found state, without waiting for the browser tab to regain focus. The queries are invalidated rather than pruned or removed, so they say what Gafaelfawr holds. Any other failure, such as a 409, 422 or 502, or a request that never reached Gafaelfawr, still invalidates nothing.
- `deleteGitHubProjectMutationConfig` and `deleteGitHubProjectTemplateMutationConfig` have a new `getNotFoundInvalidateKeys(baseUrl, id)`, the keys to invalidate on a 404: the listings and the detail entry. The update configs' `getInvalidateKeys` serve for a 404 too.
