import type { NavItem, NavSection } from './SidebarLayout';

/** The sidebar item that the current path resolves to. */
export type ActiveNavMatch = {
  /** The `href` of the active item. */
  href: string;
  /**
   * True when the current path is the item's own page, false when the path
   * lies beneath it (for example a detail or "new" page in its section).
   */
  exact: boolean;
};

/** Splits a path into its non-empty segments, ignoring query and fragment. */
function pathSegments(path: string): string[] {
  const [pathname] = path.split(/[?#]/, 1);
  return pathname.split('/').filter((segment) => segment !== '');
}

/**
 * Whether `currentPath` is `href` or lies beneath it.
 *
 * Paths are compared by whole segments, so `/admin/foo/1` is within
 * `/admin/foo` but `/admin/foobar` is not. Trailing slashes and the href's
 * query string and fragment are ignored. An href that is not a site path (an
 * external URL, say) only matches when it equals the current path exactly.
 */
export function isPathWithin(currentPath: string, href: string): boolean {
  if (!currentPath) return false;
  if (!currentPath.startsWith('/') || !href.startsWith('/')) {
    return currentPath === href;
  }
  const current = pathSegments(currentPath);
  const target = pathSegments(href);
  return (
    target.length <= current.length &&
    target.every((segment, index) => segment === current[index])
  );
}

/**
 * Whether `item`'s children are shown: it has children and the current path
 * is the item's page or lies beneath it.
 */
export function isNavItemExpanded(item: NavItem, currentPath: string): boolean {
  return (
    item.children !== undefined &&
    item.children.length > 0 &&
    isPathWithin(currentPath, item.href)
  );
}

/**
 * Yields the items that can be active for `currentPath`: each item containing
 * the path, except an `exact` item the path only lies beneath. It descends
 * into the children of every containing (and so expanded) item, `exact` or
 * not.
 */
function* candidateItems(
  items: readonly NavItem[],
  currentPath: string
): Generator<NavItem> {
  for (const item of items) {
    if (!isPathWithin(currentPath, item.href)) continue;
    if (
      !item.exact ||
      pathSegments(item.href).length === pathSegments(currentPath).length
    ) {
      yield item;
    }
    if (item.children) yield* candidateItems(item.children, currentPath);
  }
}

/**
 * Resolves the sidebar item to highlight for `currentPath`.
 *
 * The active item is the one whose href is the longest whole-segment prefix
 * of the current path, across every section and every shown child. A child
 * therefore wins over its parent. An `exact` item, such as the `/admin`
 * section root, is active only on its own page: it is not the parent of the
 * pages beside it, so a page beneath its href that no other item owns (one
 * whose item is hidden, say) highlights nothing. Children are only
 * considered while their parent is expanded, so the resolved item is always
 * one the sidebar renders. Returns `null` when no item owns the current path.
 */
export function resolveActiveNavItem(
  sections: readonly NavSection[],
  currentPath: string
): ActiveNavMatch | null {
  let best: NavItem | null = null;
  let bestDepth = -1;

  for (const section of sections) {
    for (const item of candidateItems(section.items, currentPath)) {
      const depth = pathSegments(item.href).length;
      if (depth > bestDepth) {
        best = item;
        bestDepth = depth;
      }
    }
  }

  if (best === null) return null;
  return {
    href: best.href,
    exact: bestDepth === pathSegments(currentPath).length,
  };
}
