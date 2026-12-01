##########################
Admin section access
##########################

Squareone's ``/admin`` section collects the operator-facing pages: an overview of the environment, sending user notifications, managing Gafaelfawr service tokens, managing OpenID Connect clients, managing the GitHub projects of GitHub Actions token exchange, the Sentry tools page, and the raw service discovery document.
Each of the pages other than the overview and the service discovery page calls a Gafaelfawr or Semaphore API, and those APIs are guarded by Gafaelfawr scopes — scopes that are set per Phalanx environment and are not discoverable at runtime.

Squareone therefore does not hard-code which scope guards which page.
Instead every admin page has a fixed *page id*, and the ``adminPageScopes`` configuration key maps those ids to the scopes that grant access to them in your environment.

.. code-block:: yaml

   adminPageScopes:
     notifications: ['admin:notifications']
     serviceTokens: ['admin:token']
     oidcClients: ['admin:oidc']
     githubProjects: ['admin:token']
     sentry: ['exec:admin']

The values above are also the defaults, so a deployment that uses Gafaelfawr's standard admin scopes can omit ``adminPageScopes`` entirely — or name only the pages whose scopes it changes, leaving the rest at their defaults.

Page ids
========

The keys are fixed by the application; an unrecognized key fails configuration validation at startup rather than being silently ignored.

.. list-table::
   :header-rows: 1
   :widths: 20 30 50

   * - Page id
     - Route
     - Purpose
   * - ``notifications``
     - ``/admin/notifications``
     - Compose and browse the user notifications sent through Semaphore.
   * - ``serviceTokens``
     - ``/admin/service-tokens``
     - List every bot user's Gafaelfawr service tokens, create new ones, and revoke them.
   * - ``oidcClients``
     - ``/admin/oidc-clients``
     - Manage Gafaelfawr's OpenID Connect clients.
   * - ``githubProjects``
     - ``/admin/github-projects`` and the pages under it
     - Manage the GitHub projects that may exchange a GitHub Actions ID token for a Gafaelfawr token (see :ref:`admin-github-projects`).
   * - ``sentry``
     - ``/admin/sentry``
     - Link to the Sentry dashboard and exercise error and log reporting.

How the mapping is applied
==========================

Access is **any-of**: a user may use a page when they hold at least one of the scopes listed for it.
That mapping drives the whole section:

- The header user menu offers an "Admin" link to anyone who can reach at least one admin page.
- The admin sidebar lists only the pages the signed-in user holds a scope for, so nobody is offered a page that would answer ``403``.
  The :ref:`overview <admin-overview>` and the :ref:`service discovery page <admin-discovery>` have no page id: for everyone who can reach the admin section, the overview is listed first and "Service discovery" last.
- ``/admin`` is the overview, so the "Admin" link lands there whichever pages the user can reach.
- A user who can reach no admin page at all sees an "Unauthorized" note anywhere under ``/admin``, and no "Admin" link in the user menu.
- Each admin page with a page id gates on its own entry. Someone who arrives at a page directly — from a bookmark, or a link shared by a colleague with different scopes — without a scope that page lists sees an "Unauthorized" note naming the scopes that would have granted access, in place of the page. There is no redirect: the person asked for that page, so the answer is about that page.

There is no single "admin" scope.
``exec:admin`` opens the admin section only because the ``sentry`` page's default scope list happens to name it; point ``sentry`` at another scope and ``exec:admin`` grants nothing on its own.

Navigation *order* is code-defined and not configurable.
Which admin pages exist is likewise fixed by the application: ``adminPageScopes`` controls access to pages, not their presence.

.. _admin-overview:

Overview page
=============

``/admin`` shows an overview of the environment, built from Repertoire service discovery (the ``repertoireUrl`` configuration that the rest of Squareone already uses).
It has these sections:

Environment
   The environment's title, Phalanx label, name, and description, with a link to its Phalanx documentation.
   Under Repertoire 2.x, which publishes only the environment's name, the section shows just that name.

Operator links
   Cards linking to Argo CD, Chronograf, and Kafdrop, each shown only when discovery lists that UI service, with a link to the tool's own documentation when discovery has one.
   They are followed by the environment's Phalanx documentation and the raw discovery document (``/discovery`` under the ``repertoireUrl``).
   The links are not filtered by your scopes, since the admin section is already restricted to administrators.

Applications
   An alphabetical list of the Phalanx applications enabled in the environment, with a count, each linking to its page in the Phalanx documentation (``https://phalanx.lsst.io/applications/<name>/``).
   Discovery lists applications by name only, independently of the services it publishes, so the list shows no service URLs, scopes, or OpenAPI links.
   If discovery lists no applications, the section says so.

Services
   A table of every UI and API service in discovery's ``services.ui`` and ``services.internal`` maps, independent of the Applications list: service names are their own namespace, and services such as ``comanage``, ``logout``, ``settings``, and ``nublado-controller`` belong to no application of the same name.
   Each service's name and kind (``UI`` or ``API``) are sortable columns over a detail row with the service's title, its URL, the Gafaelfawr scopes it requires, and links to its documentation and, for an API, its OpenAPI specification, each shown when discovery has it.
   Repertoire 2.x publishes no titles, scopes, or documentation links, so there a row shows just the URL, plus an OpenAPI link where the API has one.
   A filter above the table narrows the rows to the services whose name or title contains the typed text, and a count shows how many rows match.
   If discovery lists no services, the section says so.

Datasets
   A table of the datasets discovery describes, such as ``dp1`` and ``prompt``: each dataset's description, links to its documentation, its Butler configuration, and its ObsCore configuration, and the names of the data services it exposes.
   A dash marks a field the dataset doesn't have; Repertoire 2.x publishes no ObsCore configuration.

InfluxDB databases
   A table of the InfluxDB databases discovery describes: each database's name, the database within its InfluxDB server, the server's URL, its Kafka schema registry, and its credentials URL, with a button to copy that URL.
   A database local to this environment is flagged "local".
   The overview never fetches the credentials themselves.

The overview needs no new configuration and no page id in ``adminPageScopes``: it is visible to anyone who passes the admin section's gate, that is, anyone who can reach at least one admin page.
Without a ``repertoireUrl``, the page says that service discovery is not configured; if discovery can't be loaded, it shows a warning with a button to try again.

.. _admin-github-projects:

GitHub projects pages
=====================

``/admin/github-projects`` lists the GitHub projects registered for Gafaelfawr's `GitHub Actions token exchange <https://gafaelfawr.lsst.io/user-guide/github-actions.html>`__.
A project lets the GitHub Actions workflows of one repository exchange the ID token that GitHub issues them for a short-lived Gafaelfawr token, within the scopes and constraints the project sets.

Each project is listed with its repository (marked "Disabled" when the project no longer matches any workflow run), the workflow it is constrained to (with the ``.github/workflows/`` directory left out, or "Any workflow"), and when it was registered.
Beneath it are the scopes its tokens may carry, its GitHub environment and Git ref constraints when set, the template it was provisioned from, if any (linked to the template's page), and its description.
The list is sorted by repository and can be re-sorted by any column.

The filter box narrows the list to the projects whose ``owner/name`` contains the typed text, ignoring case.
The filter is kept in the URL as the ``q`` query parameter, so a filtered view can be shared or bookmarked: ``/admin/github-projects?q=sqr-`` opens with the filter in place.

The "Register a GitHub project" button opens ``/admin/github-projects/new``, which registers a project directly or from a template.
Only the repository is required.
The scopes on offer are the environment's configured scopes other than the ``admin:`` and ``user:`` scopes, which Gafaelfawr never grants a project, and a project may have none.
The workflow, environment and Git ref constraints match any value when left blank, and a blank bot username is derived by Gafaelfawr as ``bot-gh-<owner>-<repo>``.
"Requested by" starts as ``gafaelfawr:`` followed by your username and can be changed or cleared.
The maximum token lifetime is one of 15 minutes, 30 minutes, 1 hour (the default), 2 hours and 6 hours, or a custom number of minutes or hours; Gafaelfawr refuses a lifetime above the limit set by ``config.githubTokenExchange.maxLifetime`` in its Helm values (six hours by default), and the form shows that refusal on the lifetime field.

A link can open the form with values filled in, through query parameters named after the fields of Gafaelfawr's API: ``repository``, ``description``, ``requested_by``, ``username``, ``workflow``, ``environment``, ``ref``, ``scopes`` (comma-separated), ``max_lifetime`` (a number of seconds or an ISO 8601 duration such as ``PT30M``), ``uid``, ``gid`` and ``groups`` (comma-separated ``name:id`` entries).
For example, ``/admin/github-projects/new?repository=lsst-sqre/sqr-120&scopes=exec:linkcheck&workflow=.github/workflows/ci.yaml`` opens the form with that repository, scope and workflow.
``requested_by`` replaces the ``gafaelfawr:`` prefill, and an empty ``requested_by=`` clears it.
A ``max_lifetime`` that is not one of the presets opens as Custom.
A value that can't be parsed, such as a UID that isn't a number, is ignored and leaves its field at the default, and a scope the form doesn't offer is left out, with a note naming it.

The optional "Template" select at the top of the form lists the enabled templates (see below).
With a template chosen, the form asks only for the repository, description and requested-by, and shows in place of the other fields what the template applies: its owners and repository pattern, its workflow, environment and Git ref constraints, its scopes and its maximum token lifetime.
Submitting provisions the project from the template, which gives it everything else and has Gafaelfawr derive its bot username; Gafaelfawr, not the form, checks that the repository belongs to one of the template's owners and matches its pattern, and its refusal is shown on the repository field with your input kept.
Provisioning a repository that was already provisioned from the same template changes nothing: the page goes to the existing project, which says that it already existed.
Choosing "None" restores the full form for registering directly, with what you had entered in it.
If the templates can't be loaded, a note says so and the page registers projects directly.
A ``template`` query parameter preselects a template, so ``/admin/github-projects/new?template=technote`` opens the form for provisioning from ``technote``; a template that doesn't exist or is disabled is ignored, with a note, and the form registers directly.

Each project's repository links to its page, ``/admin/github-projects/<id>``, where a newly registered project also lands.
The page shows what Gafaelfawr recorded about the project: its id, the repository (linked to GitHub), the bot username (including one Gafaelfawr derived), the repository and owner ids pinned when the repository was set, the template it was provisioned from (linked to the template's page) or "Created directly", whether it is enabled, whom it was requested by, and who created and last modified it, and when.

A workflow snippet follows, with a button to copy it: the GitHub Actions job fragment that obtains a token for the project, with the job's ``permissions`` (``contents: read`` and ``id-token: write``) and a step running `lsst-sqre/gafaelfawr-token-action <https://github.com/lsst-sqre/gafaelfawr-token-action>`__ with this site's ``baseUrl`` as its ``base-url`` input and the project's scopes as its ``scopes`` input (left out when the project has no scopes).
Beneath the snippet, the page names the workflow file, GitHub environment and Git ref that the job must match, for those the project sets, and says that later steps of the job read the token as ``${{ steps.gafaelfawr.outputs.token }}``.
For a disabled project, it warns that Gafaelfawr refuses the exchange until the project is enabled.

Beneath that is the same form as for registering, filled in with the project's values.
Saving sends Gafaelfawr only the fields you changed; a field you cleared is cleared, and clearing the bot username has Gafaelfawr derive it again from the repository.
Changing the repository keeps the bot username unless you clear that too.
Saving with nothing changed sends nothing.
Edits apply to tokens minted afterwards: tokens already minted keep their scopes and lifetime until they expire.

Each project's actions menu in the listing opens its page ("Edit"), disables or enables it, and deletes it, as do the buttons on the project's page.
Disabling and deleting both revoke the tokens Gafaelfawr has already issued for the project, so each asks for confirmation first; a disabled project can be enabled again, a deleted one cannot.
Enabling takes effect at once, without a confirmation, unless the project's constraints now overlap those of another enabled project for the same repository: Gafaelfawr then refuses, and its message is shown in the project's row or beside the button.
Deleting a project from its page returns to the listing.

``/admin/github-projects/templates`` lists the GitHub project templates: the pre-approved shapes that a provisioner such as Templatebot creates projects from, with only the ``admin:github-oidc-provision`` scope (see `provisioning projects from templates <https://gafaelfawr.lsst.io/user-guide/github-actions.html#github-actions-provisioning>`__).
While you are on any ``/admin/github-projects`` page, the sidebar shows a "Templates" link indented beneath "GitHub projects".
Each template is listed with its name (marked "Disabled" when no more projects may be provisioned from it), the GitHub owners whose repositories may use it, the workflow it constrains projects to, how many projects were provisioned from it (linked to the list of those projects), and when it was created.
Beneath it are its description, the pattern a repository name must match (or "Any repository name"), and the scopes its projects get.
The list is sorted by name and can be re-sorted by any column.
The project counts come from the list of every project, grouped by the template each was provisioned from; if that list can't be loaded, the templates are still listed, with the counts left blank.

The "New template" button opens ``/admin/github-projects/templates/new``, which creates a template.
The name and at least one owner are required.
The name is a lowercase identifier of letters, digits and single hyphens, such as ``technote``, that provisioners use to name the template; it can't be changed later, and ``new`` is refused because it is the address of the create page.
The owners are the GitHub organizations or users whose repositories may be provisioned from the template, entered one per line; Gafaelfawr looks each up on GitHub and refuses one it can't find.
The optional repository pattern is a regular expression that a repository's name, without its owner, must match in full, ignoring case; Gafaelfawr checks it and shows its refusal on the field.
The workflow, environment and Git ref constraints, the scopes, the maximum token lifetime and the identity fields are those of the project form, and every project provisioned from the template gets them.
A link can fill in the form with the same kind of query parameters as the project form: ``name``, ``description``, ``owners`` (comma-separated), ``repository_pattern``, ``workflow``, ``environment``, ``ref``, ``scopes``, ``max_lifetime``, ``uid``, ``gid`` and ``groups``.
For example, ``/admin/github-projects/templates/new?name=technote&owners=lsst-sqre,lsst-dm&scopes=write:docverse`` opens the form with that name, those two owners and that scope.
A name already in use, an owner GitHub doesn't know, and a lifetime above the environment's limit are each shown on their field with the rest of the form kept; when Gafaelfawr can't reach GitHub, the form says that nothing was changed and offers to try again.

Each template's name links to its page, ``/admin/github-projects/templates/<name>``, where a newly created template also lands.
The page shows the template's name, whether it is enabled, its owners with the GitHub ids Gafaelfawr pinned when each was added (so a renamed or reused account is not trusted), how many projects were provisioned from it (linked to the list of those projects), and who created and last modified it, and when.
Its "Provision a project" button opens ``/admin/github-projects/new?template=<name>``, the registration form with the template chosen; while the template is disabled, the button is unavailable.
Beneath is the same form as for creating, filled in with the template's values, with the name shown but not editable.
Saving sends Gafaelfawr only the fields you changed, and a field you cleared is cleared; saving with nothing changed sends nothing.
Edits apply only to projects provisioned from the template afterwards: the projects already provisioned from it keep the settings they were given.

Each template's actions menu in the listing opens its page ("Edit"), disables or enables it, and deletes it, as do the buttons on the template's page.
Disabling a template only stops new projects from being provisioned from it, and the projects already provisioned keep working, so disabling and enabling take effect at once, without a confirmation.
Deleting a template asks for confirmation and can't be undone.
Gafaelfawr refuses to delete a template while any project provisioned from it exists; its refusal is shown in the confirmation with the advice to disable the template instead.
Deleting a template from its page returns to the listing.

``/admin/github-projects/templates/<name>/projects`` lists the projects provisioned from one template, asking Gafaelfawr for only those projects.
It is the projects listing narrowed to the template, with the same columns, filter box (kept in the ``q`` query parameter) and actions menus.
Its heading names the template and links to the template's page, and its "Provision a project" button opens ``/admin/github-projects/new?template=<name>``; while the template is disabled, the button is unavailable.
A template without projects shows an empty list with the button, and a template that doesn't exist shows a "Template not found" note with a link back to the templates.
The sidebar keeps "Templates" highlighted on this page.

Gafaelfawr serves the API behind these pages only when ``config.githubTokenExchange.enabled`` is set in its Helm values.
Where it is not, the pages say that GitHub Actions token exchange is not enabled in this environment; set ``githubProjects: []`` to hide the pages there instead.
Every one of Gafaelfawr's GitHub project and template routes requires the ``admin:token`` scope, which is why that is the pages' default scope.

.. _admin-discovery:

Service discovery page
======================

``/admin/discovery`` shows the raw Repertoire service discovery document that the overview is built from, the same document Squareone reads from ``/discovery`` under the ``repertoireUrl``.
The page links to that URL and shows the whole document as pretty-printed, syntax-highlighted JSON (with the :doc:`CodeBlock </packages/squared/code-block>` component), with line numbers and a button that copies the JSON without them.
The document isn't folded or collapsed, so your browser's find searches all of it.

Squareone caches service discovery for 5 minutes, on the server and again in the browser, so the document can be a few minutes old.
While Repertoire is unavailable, the server keeps serving the last document it received, so the document can then be older still.
The page's **Refetch** button requests the document from Repertoire again, straight from the browser so that neither cache answers, and the page updates to show it; the button is disabled while the request is in flight.

Like the overview, the page needs no new configuration and no page id in ``adminPageScopes``.
Without a ``repertoireUrl``, the page says that service discovery is not configured; if discovery can't be loaded, it shows a warning with a button to try again.

Hiding a page
=============

Configuring a page with an empty scope list hides it from everyone, which is the supported way to switch a page off in an environment where the underlying service is not deployed:

.. code-block:: yaml

   adminPageScopes:
     oidcClients: []

Relationship to the ingress
===========================

This mapping is a client-side gate.
The authoritative restriction on the ``/admin`` prefix is the Gafaelfawr-authenticated ingress in Squareone's Phalanx chart, which admits users holding any of the admin scopes.
Keep the ingress's scope list and ``adminPageScopes`` in agreement: a scope that ``adminPageScopes`` grants a page but the ingress does not admit leaves the user unable to reach the page at all.
