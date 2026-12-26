#############################
Overview of GitHub Actions CI
#############################

Squareone uses GitHub Actions to drive both continuous integration (CI) and continuous delivery (CD) workflows.
This page gives an overview of the CI workflows and how they work together.

For an overview of the tooling that GitHub Actions runs for testing and releases, see :doc:`monorepo-architecture`.

Workflow architecture overview
==============================

Squareone uses a combination of standalone and reusable workflows:

.. code-block:: text

   ci.yaml
   ├─→ build-squareone.yaml (reusable)
   ├─→ Builds Docker images for branches/PRs
   └─→ Builds the documentation and uploads it to Docverse

   release.yaml (on push to main)
   └─→ Creates GitHub Releases
       └─→ Triggers docker-release.yaml
           └─→ build-squareone.yaml (reusable)

   dependabot-changesets.yaml
   └─→ Auto-generates changesets for Dependabot PRs

   codeql-analysis.yaml
   └─→ Security scanning (weekly + on main)

.. dropdown:: Currently disabled workflows

   .. code-block:: text

      chromatic-squareone.yaml (disabled)
      chromatic-squared.yaml (disabled)
      ├─→ run-chromatic.yaml (reusable)
      └─→ Visual regression testing infrastructure (available for future use)

See individual sections below for detailed documentation of each workflow.

.. _ci-workflow-conventions:

Conventions for workflow files
==============================

All workflows follow these conventions.
Keep to them when you add or change a workflow.

Actions are pinned by commit SHA
    Every ``uses:`` reference to an action or to a reusable workflow in another repository names a full commit SHA, followed by a comment with the release that the SHA corresponds to (for example, ``actions/checkout@<sha> # v7.0.1``).
    Dependabot's ``github-actions`` updates keep both the SHA and the comment current.
    When you add an action, resolve the SHA from the upstream release tag.

Token permissions are declared per job
    The repository's default ``GITHUB_TOKEN`` is read-only.
    Each workflow sets a minimal top-level ``permissions:`` block, and a job that needs more declares only the permissions it uses.

Checkouts don't keep credentials
    ``actions/checkout`` runs with ``persist-credentials: false`` unless a later step in the same job pushes with Git, as in ``dependabot-changesets.yaml``.

Expressions are not expanded inside scripts
    Values such as workflow inputs and event data are bound to an ``env:`` variable on the step and used as a quoted shell variable, rather than written as ``${{ ... }}`` inside ``run:`` scripts.

Building and publishing are separate jobs
    A job that runs code from the repository or its dependencies doesn't hold publishing credentials.
    For example, the ``docs`` job builds the documentation and the ``docs-upload`` job, which checks out nothing, uploads it.
    The ``release`` job in ``release.yaml`` is the exception: the Changesets action builds and publishes the packages in one step, so that job both runs repository code and holds the publishing tokens.

Secrets are passed to the step that uses them
    A secret is set in the ``env:`` or ``with:`` of the step that needs it, and a reusable workflow receives only the named secrets that it uses.

Testing branches and pull requests — ci.yaml
============================================

The ``ci.yaml`` workflow tests each pull request and pushes to ``main``.
This CI workflow builds each package and application, and runs tests and linters with Turborepo pipelines.

**Triggers:**

- ``push``: All branches except ``dependabot/**``, ``renovate/**``, ``tickets/**``, ``u/**``, and ``changesets-ghcommit-temp/**``
- ``pull_request``: All pull requests

Workflow jobs
-------------

The ``ci.yaml`` workflow consists of five main jobs:

Path filtering (changes job)
^^^^^^^^^^^^^^^^^^^^^^^^^^^^

Uses the ``dorny/paths-filter`` action to detect if the :file:`docs/` directory has changed.
This allows the documentation build job to run conditionally, saving CI time when docs haven't been modified.

Main testing (test job)
^^^^^^^^^^^^^^^^^^^^^^^

Runs comprehensive testing in a Playwright container (``mcr.microsoft.com/playwright``).
The container ensures consistent browser testing environments.

Key steps:

1. **Docker Version Validation**: Runs :file:`packages/repo-scripts/src/validate-docker-versions.js` to ensure Dockerfile version tags match :file:`package.json` versions for Node.js, pnpm, and Turborepo
2. **Biome Format Check**: Verifies code formatting for JavaScript, TypeScript, JSON, and CSS with Biome_
3. **YAML Format Check**: Verifies YAML file formatting with Prettier_ (Biome doesn't support YAML)
4. **Biome Lint**: Runs Biome linting for correctness, accessibility, performance, security, and code style
5. **ESLint**: Runs ESLint with Turborepo remote caching for comprehensive rule coverage
6. **Build**: Builds all packages and applications with Turborepo remote caching
7. **Test**: Runs vitest tests and Storybook tests with Turborepo remote caching

The workflow uses :doc:`Turborepo's remote caching <remote-cache>` (configured via ``TURBO_TOKEN``, ``TURBO_API``, ``TURBO_TEAM``) to speed up builds by reusing cached results from previous runs.

.. note::

   The CI workflow uses both Biome and ESLint for linting. Biome provides fast, modern linting and formatting, while ESLint continues to run for comprehensive rule coverage. This dual linting approach ensures thorough code quality validation during the transition period.

Docker image build (build-squareone job)
^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^

Builds Docker images for the squareone application using the :file:`.github/workflows/build-squareone.yaml` reusable workflow.

**Conditional execution:**

- Runs on: Git tags, ``tickets/**`` branches, ``dependabot/**`` PRs, ``changeset-release/**`` branches
- **Push behavior**: Pushes images to ``ghcr.io`` registry *except* for:

  - ``dependabot/**`` branches (build-only validation)
  - ``changeset-release/**`` branches (build-only validation)

For branches that push images, they are tagged with the branch name.
For example, the ``tickets/DM-40262`` branch will build and push the ``ghcr.io/lsst-sqre/squareone:tickets-DM-40262`` image.
You can use these images to test your application in Phalanx development environments without making a full release.

This is the only job in ``ci.yaml`` that can push images.
It grants the ``actions: write``, ``contents: read``, ``packages: write`` and ``statuses: read`` permissions, which is the set that the ``lsst-sqre/multiplatform-build-and-push`` workflow declares.
A job that calls a reusable workflow has to grant every permission that the called workflow declares.

.. note::

   Each application has its own build job in ``ci.yaml``.
   Remember to add a new job when you add an application to Squareone.

Documentation build (docs job)
^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^

Runs conditionally only if the :file:`docs/` directory has changed (based on the ``changes`` job output).

Builds the Sphinx-based documentation site with nox, checks its links, and stores the HTML as a workflow artifact for the ``docs-upload`` job.
Because this job runs the Sphinx build, it only has a read-only token.

Documentation upload (docs-upload job)
^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^

Runs after the ``docs`` job, and is skipped when that job is skipped.

Downloads the HTML artifact and uploads it to Docverse with the ``lsst-sqre/docverse-upload`` action, which publishes the site at https://squareone.lsst.io.
The default branch is deployed to https://squareone.lsst.io/ and other branches are deployed to https://squareone.lsst.io/v/.

This job doesn't check out the repository or run any project code.
It is the only job in ``ci.yaml`` with the ``id-token: write`` permission, which authenticates the upload to Docverse, and the ``pull-requests: write`` permission, which lets the action comment on the pull request with links to the uploaded edition.
Because the upload is its own job, you can re-run it without rebuilding the documentation if the upload fails.

Code quality and validation tools
==================================

The CI workflow uses several tools to ensure code quality, consistency, and correct configuration.

Docker version validation
-------------------------

The :file:`packages/repo-scripts/src/validate-docker-versions.js` script ensures that all Dockerfile version tags stay synchronized with the versions specified in :file:`package.json`.

**What it validates:**

- Node.js versions match between Dockerfiles and package.json ``engines.node``
- pnpm versions match between Dockerfiles and package.json ``packageManager``
- Turborepo versions match between Dockerfiles and package.json ``devDependencies.turbo``

This prevents runtime errors caused by version mismatches between development and production environments.
The same validation runs locally via pre-commit hooks when Dockerfiles are modified.

**Usage:**

.. code-block:: bash

   pnpm validate-docker

See :file:`docs/dev/docker-version-validation.md` for complete documentation.

Biome — Modern linting and formatting
--------------------------------------

Biome_ is the primary tool for code formatting and linting in the monorepo.
It provides fast, consistent formatting and catches common errors, accessibility issues, security vulnerabilities, and code style problems.

**What Biome validates:**

- **Formatting**: JavaScript, TypeScript, JSON, and CSS (including CSS Modules)
- **Linting**:

  - Correctness (unused variables, parameters, implicit returns)
  - Accessibility (a11y rules for React components)
  - Security (no eval, no dangerouslySetInnerHTML without sanitization)
  - Performance (key props in React, useMemo/useCallback usage)
  - Code style (consistent naming, import organization)
  - Suspicious patterns (explicit any, console statements)

**Configuration:** :file:`biome.json` at repository root

**CI commands:**

.. code-block:: bash

   pnpm biome:format:check   # Check formatting
   pnpm biome:lint           # Run linting

.. note::

   Biome does not support YAML files. YAML formatting is handled separately with Prettier.

ESLint — Comprehensive rule coverage
-------------------------------------

ESLint continues to run alongside Biome to provide comprehensive rule coverage, especially for framework-specific rules (Next.js, React) and complex linting scenarios.

**Why both tools:**

- **Biome**: Fast, modern tool with great DX for core JavaScript/TypeScript/CSS
- **ESLint**: Mature ecosystem with framework-specific plugins and rules

This dual linting approach ensures thorough validation while the team evaluates the long-term tooling strategy.

**Configuration:**

- Root: :file:`packages/eslint-config/` (shared config)
- Per-package: :file:`.eslintrc.js` files

**CI command:**

.. code-block:: bash

   pnpm lint   # Runs via Turborepo with remote caching

Prettier — YAML formatting
--------------------------

Prettier_ handles YAML file formatting since Biome doesn't support YAML.

**CI command:**

.. code-block:: bash

   pnpm prettier:yaml

Preparing and making releases — release.yaml
============================================

The release machine is driven by the ``release.yaml`` workflow, which runs the Changesets_ action, https://github.com/changesets/action.
This workflow is triggered on pushes to ``main`` and operates in two modes: :ref:`preparing releases <ci-changesets-prepare-release>` and :ref:`making releases <ci-changesets-make-release>`.

**Concurrency control:** The workflow uses a concurrency group (per workflow and ref) to prevent concurrent releases, ensuring only one release process runs at a time.

Workflow configuration
----------------------

The ``release.yaml`` workflow includes several important configuration steps:

GitHub App authentication
^^^^^^^^^^^^^^^^^^^^^^^^^

Uses the ``actions/create-github-app-token`` action to generate a GitHub token from the Squareone CI GitHub App credentials (the ``SQUAREONE_CI_GH_APP_CLIENT_ID`` variable and the ``SQUAREONE_CI_GH_APP_PRIVATE_KEY`` secret).
This token is used instead of the default ``GITHUB_TOKEN`` because commits made with the default token don't trigger subsequent GitHub Actions workflows.

The token is generated immediately before the changesets step, after the dependencies are installed, and is limited to the ``contents: write`` and ``pull-requests: write`` permissions that the changesets step uses.

The token is passed to the changesets action through its ``github-token`` input.
As of ``changesets/action`` v2, this input is the only way to supply a custom token: the ``GITHUB_TOKEN`` environment variable and the credentials configured by ``actions/checkout`` are no longer honored.
The repository is therefore checked out with the default token and ``persist-credentials: false``.

Release environment
^^^^^^^^^^^^^^^^^^^

The ``release`` job runs in the ``release`` GitHub environment.
That environment only accepts the ``main`` branch, so the job can't run from any other ref, including a manual ``workflow_dispatch`` run on a branch.

The Actions copy of ``SQUAREONE_CI_GH_APP_PRIVATE_KEY`` stays a repository secret rather than a secret of this environment.
``dependabot-changesets.yaml`` also reads it: when the App pushes the changeset commit to a Dependabot branch, or a maintainer pushes to one, the workflow runs again outside the Dependabot context and reads Actions secrets, in a job that has no environment.

GitHub Packages authentication
^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^

Creates a :file:`~/.npmrc` file to authenticate with GitHub Packages using the workflow's default ``GITHUB_TOKEN``.
This allows the workflow to publish npm packages to the GitHub Packages registry.
Publishing packages is the only thing the default token is used for in this job, so it is limited to ``contents: read`` and ``packages: write``.
``changesets/action`` v2 no longer writes :file:`.npmrc` itself from an ``NPM_TOKEN`` environment variable, so this step is what makes ``changeset publish`` able to authenticate.

Release commits and tags
^^^^^^^^^^^^^^^^^^^^^^^^

``changesets/action`` v2 pushes the release commit and the release tags through the GitHub API rather than the Git CLI.
Commits and tags created this way are signed with GitHub's GPG key and are attributed to the owner of the ``github-token`` — the ``squareone-ci[bot]`` app user.
Because the identity comes from the token, the workflow no longer needs to look up the bot's user ID or run ``git config`` to set an author identity, and the ``setupGitUser`` input that v1 required is gone.

Attribution still matters: commits authored by the GitHub App trigger subsequent workflow runs, whereas commits authored by the default ``GITHUB_TOKEN`` would not.

.. note::

   If the API push mode ever becomes a problem, setting the action's ``push-with-git-cli: true`` input restores the v1 behavior of pushing over the Git CLI.
   In that mode the workflow would again need to configure a Git identity, since the pushed commits are created locally.

.. _ci-changesets-prepare-release:

Preparing releases
------------------

First, when the changesets action detects a merge with changeset fragments in the :file:`.changeset/` directory, it creates or updates the ``changeset-release`` and associated ``Version packages`` pull request.
In this pull request, the changesets action runs the ``changeset version`` command (via the ``ci:version`` script in :file:`package.json`) to update the version numbers in ``package.json`` of all packages that have changed.
Changesets also deletes the individual changeset fragments in :file:`.changeset/` and updates the changelogs of the affected packages.

.. _ci-changesets-make-release:

Making releases
---------------

When a maintainer merges the ``changeset-release`` pull request, the changesets action runs again from the ``main`` branch.
This time, it creates the package releases for each package and application that has changed.

For each package/application, changesets creates a GitHub Release containing the changelog update and tags the ``main`` branch with the new version number.
For example, if the Squareone application is updated, the tag is ``squareone@1.2.3``.
If the ``rubin-style-dictionary`` package is updated, the tag is ``@lsst-sqre/rubin-style-dictionary@1.2.3``.

Release tags and GitHub Releases can't be changed once they exist.
A repository ruleset blocks moving or deleting a release tag, and published GitHub Releases are immutable.
If a release needs a fix, add a changeset and make a new release.

For public npm packages, changesets publishes the new version to the npm registry.
Squareone uses GitHub Packages for its npm registry.

This workflow does not handle Docker images; see :file:`docker-release.yaml` for that.
However, ``release.yaml`` does effectively trigger the Docker release workflows by creating a new GitHub release.

.. note::

   The changesets action in :file:`release.yaml` uses a GitHub App, `Squareone CI <https://github.com/organizations/lsst-sqre/settings/apps/squareone-ci>`__ to issue a GitHub token rather than the default GitHub Actions token, ``GITHUB_TOKEN``.
   This is because Git commits made via that default token don't trigger further GitHub Actions workflows.

Releasing Docker images — docker-release.yaml
=============================================

The ``docker-release.yaml`` workflow is triggered by a new GitHub release being published.
Effectively, ``docker-release.yaml`` is triggered automatically by the ``release.yaml`` workflow when it runs the second phase of making a release.

Workflow structure
------------------

The workflow uses a two-job structure:

1. **get-squareone-version**: Extracts the version number from :file:`apps/squareone/package.json`
2. **release-squareone**: Calls the :file:`.github/workflows/build-squareone.yaml` reusable workflow to build and push the Docker image with the extracted version as the tag

Release images are built without the Turborepo remote cache.
The ``release-squareone`` job sets the ``remote-cache: false`` input of ``build-squareone.yaml`` and doesn't pass ``TURBO_TOKEN``, so Turborepo builds every package from source.

This workflow currently only handles the squareone application.
If additional applications are added to the monorepo, new jobs should be added following the same pattern.

The Docker images are tagged according to their :file:`package.json` version number.
For example, if the Squareone application is updated to version 1.2.3, the full image name is ``ghcr.io/lsst-sqre/squareone:1.2.3``.

Automating changesets for Dependabot — dependabot-changesets.yaml
=================================================================

The ``dependabot-changesets.yaml`` workflow automatically creates changeset files for dependency updates made by Dependabot.
This ensures that Dependabot PRs follow the same versioning and changelog process as manual changes.

The workflow is triggered by ``pull_request`` events (opened or synchronized) and runs only for PRs created by ``dependabot[bot]``.
It uses the `StafflinePeoplePlus/dependabot-changesets <https://github.com/StafflinePeoplePlus/dependabot-changesets>`__ action to generate appropriate changeset markdown files based on the dependency changes.

Dependabot pull requests are not merged automatically.
A maintainer reviews and merges each one once its checks pass.

Security considerations
-----------------------

This workflow implements several security best practices:

- **Uses ``pull_request`` trigger** (not ``pull_request_target``) to avoid "pwn request" vulnerabilities where untrusted code could execute with write permissions
- **Verifies PR author** using ``github.event.pull_request.user.login`` instead of ``github.actor`` to prevent "Confused Deputy" attacks
- **Follows GitHub's recommendations** for safely automating Dependabot workflows

For more details on the security design, see the comments in the workflow file.

Dependabot secrets requirement
------------------------------

.. important::

   This workflow requires the GitHub App private key to be configured as a **Dependabot secret**, not just a GitHub Actions secret.

When Dependabot triggers a workflow via ``pull_request`` events, GitHub treats it as if it came from a repository fork for security reasons.
This means:

- Only **Dependabot secrets** are accessible to the workflow (GitHub Actions secrets are not available)
- The default ``GITHUB_TOKEN`` has read-only permissions
- This is by design to prevent secret leakage through malicious dependency updates

The workflow uses a GitHub App (Squareone CI) to generate a token that can trigger other workflows (commits made with the default ``GITHUB_TOKEN`` don't trigger workflows).
The token is limited to the ``contents: write`` and ``pull-requests: read`` permissions, and the workflow's default ``GITHUB_TOKEN`` has no permissions at all.
The app's private key must be available as a Dependabot secret.
The app's client ID (``SQUAREONE_CI_GH_APP_CLIENT_ID``) is a non-secret repository **variable**; Dependabot's secret isolation applies only to secrets, so the variable resolves normally in the Dependabot context.

Configuring Dependabot secrets
^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^

Organization administrators must configure these secrets at the organization or repository level:

1. Navigate to Settings → Security → Secrets and variables → Dependabot
2. Create a Dependabot secret with the same value as the secret used by ``release.yaml``:

   - ``SQUAREONE_CI_GH_APP_PRIVATE_KEY`` (PEM-formatted private key)

3. Set repository access to include ``squareone``

.. note::

   The private key must be duplicated (exist as both an Actions repository secret and a Dependabot secret) because GitHub isolates Dependabot workflows for security.
   ``release.yaml`` reads the Actions copy, and so does ``dependabot-changesets.yaml`` on runs that Dependabot itself did not trigger.
   If the credentials are rotated, both copies must be updated.

Without the Dependabot secret configured, the workflow will fail to generate a token even though the secret used by ``release.yaml`` is properly configured.

.. note::

   If the ``SQUAREONE_CI_GH_APP_CLIENT_ID`` variable ever fails to resolve in a Dependabot-triggered run, the fallback is to additionally store the client ID as a Dependabot secret with the same name and reference it via ``secrets.`` in this workflow only.

For more information, see GitHub's documentation on `Automating Dependabot with GitHub Actions <https://docs.github.com/en/code-security/tutorials/secure-your-dependencies/automate-dependabot-with-actions>`__ and `Managing encrypted secrets for Dependabot <https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/manage-your-dependency-security/configure-access-to-private-registries>`__.

.. _dependabot-config-cadence:

Dependabot cadence and groups
=============================

All four ecosystems in :file:`.github/dependabot.yml` update **monthly** at 03:00 America/New_York.
The npm ecosystem uses broad catchall groups rather than per-package-ecosystem ones:

.. list-table::
   :header-rows: 1
   :widths: 20 25 55

   * - Ecosystem
     - Groups
     - Notes
   * - ``npm``
     - ``security-patch``, ``development``, ``runtime``
     - ``security-patch`` carries ``applies-to: security-updates`` and covers patch/minor security fixes. ``development`` and ``runtime`` apply to ordinary version updates and are catchalls keyed on ``dependency-type``, so nearly every routine bump lands in one of two large PRs per month.
   * - ``github-actions``
     - ``actions``
     - Single group for all action version bumps.
   * - ``pip``
     - ``pip``
     - Documentation build dependencies.
   * - ``docker``
     - ``docker``
     - Base images. Scoped to ``directories: ['/apps/*']`` because the only Dockerfile lives at :file:`apps/squareone/Dockerfile` — under the earlier ``directory: '/'`` no docker PR was ever opened. The ``directories`` key globs; ``directory`` does not. Majors are blocked here too.

Two configuration-wide rules apply to npm:

- **Major versions are blocked** by an ``ignore`` rule for ``version-update:semver-major``, so major upgrades are always a manual change. The ``docker`` ecosystem carries the same rule; ``github-actions`` and ``pip`` do not.
- **A cooldown delays new releases** (3 days for patch, 5 for minor) to mitigate supply-chain attacks. Core framework packages (``react``, ``react-dom``, ``next``, ``@next/*``, ``typescript``) and ``@types/*`` are excluded from the cooldown; security updates bypass it automatically.

.. note::

   Because the ``development`` group is a monthly catchall, its PR can cross several minor versions of a tool at once, and version-pinning that lives *outside* :file:`package.json` will not be updated by Dependabot. Three known couplings must be fixed by hand on the PR branch:

   - :file:`apps/squareone/Dockerfile` pins ``turbo`` for the ``turbo prune`` step; ``validate-docker-versions.js`` requires an exact match with ``package.json``. See the ``docker-version-validation`` skill.
   - :file:`biome.json` pins the Biome ``$schema`` version; ``validate-biome-schema.js`` requires it to match the installed ``@biomejs/biome``. See the ``biome-migrate`` skill.
   - The Node base image in :file:`apps/squareone/Dockerfile` must match ``engines.node`` in the root :file:`package.json` to **major.minor** precision (patch differences are allowed). A Docker-group PR bumping the Node *minor* therefore also needs ``engines.node`` updated in the same PR; a patch bump passes on its own.

   Both validators run early in the ``test`` job and fail the build before the linting, type-checking, and test steps execute — so a failure in one can mask further breakage behind it. Re-run the full ``pnpm localci`` locally after fixing.

Reusable workflows
==================

Squareone uses reusable workflows to share common build logic across multiple workflows.
These workflows are defined with the ``workflow_call`` trigger and can be called from other workflows.

build-squareone.yaml — Docker image build
-----------------------------------------

**Purpose:** Shared workflow for building and optionally pushing the squareone Docker image.

**Called by:**

- ``ci.yaml`` (for branch and PR builds)
- ``docker-release.yaml`` (for release builds)

**Inputs:**

- ``tag`` (optional): Tag for the Docker image. If not provided, derived from the git branch name.
- ``push`` (optional, default: true): Whether to push the image to the registry. Set to ``false`` for build-only validation.
- ``additional-tags`` (optional): Comma-separated additional tags for the image.
- ``remote-cache`` (optional, default: true): Whether the image build uses the Turborepo remote cache. Set to ``false`` to build every package from source, as release builds do.

**Secrets:**

- ``SENTRY_AUTH_TOKEN`` (required): For uploading source maps to Sentry
- ``TURBO_TOKEN`` (optional): For Turborepo remote caching. Only used when ``remote-cache`` is true.

The workflow uses the ``lsst-sqre/multiplatform-build-and-push`` reusable workflow to build multi-platform Docker images (linux/amd64, linux/arm64) and push them to ``ghcr.io``.

**Image size reporting:**

The workflow includes a ``report-size`` job that automatically reports Docker image sizes after successful builds.
This job only runs when ``inputs.push`` is ``true`` (i.e., when images are actually pushed to the registry).

The job reports sizes for each platform (linux/amd64 and linux/arm64) separately, showing both:

- **Compressed size**: The size of data downloaded from the container registry during image pulls
- **Uncompressed size**: The runtime memory footprint of the image layers in Kubernetes pods

Size reports appear in two locations:

1. **Workflow annotations**: Quick-view notices at the top of the workflow run (similar to Docker build summaries)
2. **Job summary**: A formatted table in the ``report-size`` job summary showing per-platform sizes

The job uses the ``crane`` tool to inspect image manifests and configs from the GitHub Container Registry (ghcr.io).
Compressed sizes are calculated from the manifest layer sizes, while uncompressed sizes are extracted from the image configuration history.

**Permissions:** The workflow declares no permissions at the top level.
The ``build`` job grants the four permissions that ``multiplatform-build-and-push`` declares (``actions: write``, ``contents: read``, ``packages: write`` and ``statuses: read``), so the job that calls ``build-squareone.yaml`` has to grant the same four.
The ``report-size`` job only has ``packages: read``, and authenticates to the container registry with the default ``GITHUB_TOKEN``.

run-chromatic.yaml — Storybook visual testing
---------------------------------------------

**Purpose:** Shared workflow for building Storybook and publishing to Chromatic for visual regression testing.

**Status:** Infrastructure exists but currently not actively used (calling workflows are disabled).

**Called by:**

- ``chromatic-squareone.yaml`` (disabled)
- ``chromatic-squared.yaml`` (disabled)

**Inputs:**

- ``path`` (required): Path to the Storybook directory (e.g., ``apps/squareone`` or ``packages/squared``)
- ``workspaceFilter`` (required): Turborepo workspace filter (e.g., ``squareone`` or ``@lsst-sqre/squared``)

**Secrets required:**

- ``token``: Chromatic project token
- ``TURBO_TOKEN``: For Turborepo remote caching

**Behavior:**

- Builds Storybook using Turborepo (manual build instead of letting Chromatic build)
- On non-main branches: Publishes to Chromatic for visual regression testing
- On main branch: Publishes to Chromatic with ``autoAcceptChanges: true`` to update baselines

CodeQL security scanning — codeql-analysis.yaml
===============================================

The ``codeql-analysis.yaml`` workflow performs automated security vulnerability scanning using GitHub's CodeQL analysis.

**Triggers:**

- ``push``: On pushes to the ``main`` branch
- ``pull_request``: On pull requests targeting the ``main`` branch
- ``schedule``: Weekly on Wednesdays at 9:29 UTC (cron: ``29 9 * * 3``)

**Languages analyzed:**

- ``javascript-typescript``: JavaScript and TypeScript code
- ``actions``: GitHub Actions workflow files

**Permissions required:**

- ``actions: read``
- ``contents: read``
- ``security-events: write``

The workflow uses GitHub's ``codeql-action`` to initialize CodeQL, autobuild the codebase, and perform security analysis.
Results are automatically uploaded to GitHub Security where they can be reviewed in the Security tab.

This provides automated detection of common security vulnerabilities such as SQL injection, cross-site scripting (XSS), code injection, and other CWE-classified security issues.

Chromatic visual testing workflows (disabled)
=============================================

Squareone has infrastructure in place for Chromatic visual regression testing, but these workflows are currently disabled.

chromatic-squareone.yaml
-------------------------

**Status:** DISABLED (``if: false`` in workflow)

**Purpose:** Visual regression testing for the squareone application's Storybook.

**Trigger (when enabled):**

- ``push``: All branches except ``dependabot/**``, ``renovate/**``, and tags

**Configuration:**

- Calls the ``run-chromatic.yaml`` reusable workflow
- Uses ``SQUAREONE_CHROMATIC_TOKEN`` secret
- Targets the ``apps/squareone`` Storybook

chromatic-squared.yaml
----------------------

**Status:** DISABLED (``if: false`` in workflow)

**Purpose:** Visual regression testing for the squared package's Storybook.

**Trigger (when enabled):**

- ``push``: All branches except ``dependabot/**``, ``renovate/**``, and tags

**Configuration:**

- Calls the ``run-chromatic.yaml`` reusable workflow
- Uses ``SQUARED_CHROMATIC_TOKEN`` secret
- Targets the ``packages/squared`` Storybook

Re-enabling Chromatic workflows
-------------------------------

To re-enable these workflows:

1. Remove the ``if: false`` condition from the workflow files
2. Ensure the Chromatic project tokens are configured as secrets:

   - ``SQUAREONE_CHROMATIC_TOKEN``
   - ``SQUARED_CHROMATIC_TOKEN``

3. Ensure the ``TURBO_TOKEN`` secret is available for remote caching

The workflows will then run on every push to publish Storybook builds to Chromatic for visual regression testing.

Secrets and variables reference
===============================

This section documents all GitHub Actions secrets and variables required for the Squareone workflows.

GitHub Actions secrets
----------------------

.. list-table::
   :header-rows: 1
   :widths: 30 50 20

   * - Secret Name
     - Purpose
     - Used By
   * - ``SQUAREONE_CI_GH_APP_PRIVATE_KEY``
     - Private key for Squareone CI GitHub App (PEM format). Belongs in the secrets of the ``release`` environment.
     - release.yaml
   * - ``SENTRY_AUTH_TOKEN``
     - Sentry authentication token for uploading source maps
     - ci.yaml (via build-squareone.yaml), docker-release.yaml (via build-squareone.yaml)
   * - ``TURBO_TOKEN``
     - Turborepo remote cache authentication token. Not used for release image builds.
     - ci.yaml (directly and via build-squareone.yaml), run-chromatic.yaml
   * - ``OOK_TOKEN``
     - Ook token used by the documentation build and link check (organization secret)
     - ci.yaml (docs job)
   * - ``SLACK_ALERT_WEBHOOK``
     - Slack webhook for failure notifications (organization secret)
     - periodic-ci.yaml
   * - ``SQUAREONE_CHROMATIC_TOKEN``
     - Chromatic project token for squareone Storybook (currently unused, workflows disabled)
     - chromatic-squareone.yaml (disabled)
   * - ``SQUARED_CHROMATIC_TOKEN``
     - Chromatic project token for squared Storybook (currently unused, workflows disabled)
     - chromatic-squared.yaml (disabled)

GitHub Actions variables
------------------------

.. list-table::
   :header-rows: 1
   :widths: 30 50 20

   * - Variable Name
     - Purpose
     - Used By
   * - ``SQUAREONE_CI_GH_APP_CLIENT_ID``
     - Client ID of the Squareone CI GitHub App (non-sensitive; distinct from the numeric App ID). Used by ``actions/create-github-app-token@v3`` to generate tokens that trigger workflows.
     - release.yaml, dependabot-changesets.yaml
   * - ``TURBO_API``
     - Turborepo remote cache API endpoint URL
     - ci.yaml, build-squareone.yaml, run-chromatic.yaml
   * - ``TURBO_TEAM``
     - Turborepo team/organization identifier
     - ci.yaml, build-squareone.yaml, run-chromatic.yaml

Dependabot secrets
------------------

.. important::

   The following secret must be configured as a **Dependabot secret** for the ``dependabot-changesets.yaml`` workflow to function.
   Workflows triggered by Dependabot can't read GitHub Actions secrets or environment secrets.

.. list-table::
   :header-rows: 1
   :widths: 30 50 20

   * - Secret Name
     - Purpose
     - Used By
   * - ``SQUAREONE_CI_GH_APP_PRIVATE_KEY``
     - GitHub App private key (same value as the ``release`` environment secret)
     - dependabot-changesets.yaml

The app's client ID is **not** duplicated as a Dependabot secret: it is read from the ``SQUAREONE_CI_GH_APP_CLIENT_ID`` repository variable, and Dependabot's secret isolation does not apply to non-secret variables.
(If the variable ever fails to resolve in a Dependabot-triggered run, add it as a Dependabot secret and reference it via ``secrets.`` in ``dependabot-changesets.yaml`` only.)

Configuration notes
-------------------

**Configuring GitHub Actions Secrets:**

1. Navigate to repository Settings → Security → Secrets and variables → Actions
2. Click "New repository secret" or use organization-level secrets
3. Add each secret with its corresponding value

**Configuring environment secrets:**

1. Navigate to repository Settings → Environments and select the environment (``release``)
2. Under "Environment secrets", click "Add environment secret"
3. Add the secret with its corresponding value

An environment secret is only available to jobs that run in that environment, and the ``release`` environment only accepts the ``main`` branch.

**Configuring GitHub Actions Variables:**

1. Navigate to repository Settings → Security → Secrets and variables → Actions
2. Select the "Variables" tab
3. Click "New repository variable"
4. Add each variable with its corresponding value

**Configuring Dependabot Secrets:**

1. Navigate to repository Settings → Security → Secrets and variables → Dependabot
2. Click "New repository secret" or use organization-level secrets
3. Add the required secret (``SQUAREONE_CI_GH_APP_PRIVATE_KEY``)
4. Set repository access to include the squareone repository

.. note::

   When rotating the Squareone CI GitHub App private key, both the ``release`` environment secret AND the Dependabot secret must be updated.
   The client ID (``SQUAREONE_CI_GH_APP_CLIENT_ID`` variable) is stable for the lifetime of the app and does not rotate with the key.
