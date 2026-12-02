##########################
Admin section access
##########################

Squareone's ``/admin`` section collects the operator-facing pages: an overview of the environment, sending user notifications, managing Gafaelfawr service tokens, managing OpenID Connect clients, the Sentry tools page, and the raw service discovery document.
Each of the pages other than the overview and the service discovery page calls a different API, and each of those APIs is guarded by its own Gafaelfawr scope — scopes that are set per Phalanx environment and are not discoverable at runtime.

Squareone therefore does not hard-code which scope guards which page.
Instead every admin page has a fixed *page id*, and the ``adminPageScopes`` configuration key maps those ids to the scopes that grant access to them in your environment.

.. code-block:: yaml

   adminPageScopes:
     notifications: ['admin:notifications']
     serviceTokens: ['admin:token']
     oidcClients: ['admin:oidc']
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
