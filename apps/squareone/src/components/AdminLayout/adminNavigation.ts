import type { AppConfigContextValue } from '../../hooks/useStaticConfig';
import {
  type AdminPageId,
  hasAdminPageAccess,
} from '../../lib/config/adminPageScopes';
import type { NavItem, NavSection } from '../SidebarLayout';

/**
 * A nav item, tagged with the page id its scopes are configured under.
 *
 * An item without a `pageId` is ungated: it is visible to everyone the admin
 * layout's any-admin `AdminRequired` gate admits, whichever page scopes they
 * hold. An item's `children` (sub-pages listed beneath it) carry no page id:
 * they sit under the parent's route and share its gate, so they are shown
 * exactly when the parent is.
 */
type AdminNavItem = NavItem & { pageId?: AdminPageId };

/**
 * The admin pages, in the order they appear in the sidebar.
 *
 * Order is code-defined and deliberately not configurable. The `/admin`
 * overview leads the list and the raw service discovery document closes it;
 * both are ungated, so every admin user has somewhere to land. Adding a gated
 * page means adding its id to `ADMIN_PAGE_IDS` (and the config schema) as well
 * as an entry here; an ungated page needs only the entry.
 *
 * The overview is the section root, not the parent of the pages beside it, so
 * it is `exact`: a page beneath `/admin` whose item is filtered out (or that
 * has no item) highlights nothing rather than "Overview". Every other item
 * stays highlighted, as an ancestor, on the pages beneath it.
 */
const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { href: '/admin', label: 'Overview', exact: true },
  {
    pageId: 'notifications',
    href: '/admin/notifications',
    label: 'User notifications',
  },
  {
    pageId: 'serviceTokens',
    href: '/admin/service-tokens',
    label: 'Service tokens',
  },
  {
    pageId: 'oidcClients',
    href: '/admin/oidc-clients',
    label: 'OIDC clients',
  },
  {
    pageId: 'githubProjects',
    href: '/admin/github-projects',
    label: 'GitHub projects',
    children: [
      { href: '/admin/github-projects/templates', label: 'Templates' },
    ],
  },
  { pageId: 'sentry', href: '/admin/sentry', label: 'Sentry' },
  { href: '/admin/discovery', label: 'Service discovery' },
];

/** `item` as the sidebar takes it, without its page id. */
function toNavItem({ href, label, exact, children }: AdminNavItem): NavItem {
  return {
    href,
    label,
    ...(exact ? { exact } : {}),
    ...(children ? { children } : {}),
  };
}

/**
 * Builds the admin sidebar navigation for a user holding `userScopes`.
 *
 * The navigation is flat (a single section with no category label), though
 * an item may list sub-pages, which the sidebar shows indented beneath it
 * while the current page lies within it. Ungated items (those without a
 * `pageId`: the Overview and Service discovery) are always included; gated
 * pages appear only when their configured scopes (see `adminPageScopes.ts`)
 * intersect the user's Gafaelfawr scopes, so nobody is offered a page that
 * would answer 403. A gated item's sub-pages come and go with it. Ungated
 * items are not filtered here because the admin layout's `AdminRequired`
 * gate already keeps out anyone who can reach no admin page.
 */
export function getAdminNavigation(
  config: AppConfigContextValue,
  userScopes: readonly string[]
): NavSection[] {
  const items = ADMIN_NAV_ITEMS.filter(
    (item) =>
      item.pageId === undefined ||
      hasAdminPageAccess(config, userScopes, item.pageId)
  ).map(toNavItem);

  return items.length > 0 ? [{ items }] : [];
}
