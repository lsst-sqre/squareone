---
'squareone': minor
---

Show a copyable workflow snippet on the `/admin/github-projects/<id>` page

- A new "Workflow snippet" section, beneath the project's details, gives the GitHub Actions job fragment that obtains a Gafaelfawr token for the project: `permissions` with `contents: read` and `id-token: write`, and a step with `id: gafaelfawr` that runs `lsst-sqre/gafaelfawr-token-action@v1` with `base-url` set to this site's base URL and a `scopes` input listing the project's scopes. A project without scopes gets no `scopes` input. The copy button copies the fragment.
- The section names each constraint the project sets that the job must meet: the workflow file it is defined in (saying when that is a reusable workflow in another repository, where the steps then belong), the GitHub environment it runs in, and the Git ref or ref prefix of the run. A project without constraints says that any workflow run of the repository can obtain a token.
- It says that later steps of the same job read the token as `${{ steps.gafaelfawr.outputs.token }}`, and, for a disabled project, that Gafaelfawr refuses the exchange until the project is enabled.
