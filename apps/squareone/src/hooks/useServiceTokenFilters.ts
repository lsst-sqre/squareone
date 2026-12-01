import type { SortOrder, TokenSort } from '@lsst-sqre/gafaelfawr-client';
import { useSearchParams } from 'next/navigation';
import { useCallback, useMemo } from 'react';
import usePushQueryParams from './usePushQueryParams';

/**
 * The service-token listing state held in the URL, keyed like
 * `AdminTokenFilters` so it spreads straight into `useAdminTokens`.
 */
export type ServiceTokenFilters = {
  /** The field Gafaelfawr sorts the listing by. */
  sort: TokenSort;
  /** The direction of the sort. */
  order: SortOrder;
};

type UseServiceTokenFiltersReturn = {
  /** The listing state parsed from the URL, with defaults filled in. */
  filters: ServiceTokenFilters;
  /** Push a new sort into the URL (a new history entry). */
  setSort: (sort: TokenSort, order: SortOrder) => void;
};

/** The default sort field: bot username. */
export const DEFAULT_SERVICE_TOKEN_SORT: TokenSort = 'username';

/** The default sort direction: ascending (A–Z, or oldest first). */
export const DEFAULT_SERVICE_TOKEN_ORDER: SortOrder = 'asc';

/** The sort fields Gafaelfawr's token listing accepts. */
const SORT_FIELDS: readonly TokenSort[] = ['username', 'created'];

/** The sort directions Gafaelfawr's token listing accepts. */
const SORT_ORDERS: readonly SortOrder[] = ['asc', 'desc'];

/**
 * Parse a URL parameter as one of `allowed`, or `undefined` when it is absent
 * or not one of them (so the default applies).
 */
function parseOneOf<T extends string>(
  value: string | null,
  allowed: readonly T[]
): T | undefined {
  return allowed.find((candidate) => candidate === value);
}

/**
 * Write `value` to the `key` parameter, or drop the parameter when `value` is
 * the default, so the default view keeps a clean URL.
 */
function setOrDeleteDefault(
  params: URLSearchParams,
  key: string,
  value: string,
  defaultValue: string
): void {
  if (value === defaultValue) {
    params.delete(key);
  } else {
    params.set(key, value);
  }
}

/**
 * Manage the `/admin/service-tokens` listing state via the URL query string.
 *
 * Modeled on {@link useAdminNotificationFilters}: the URL is the single source
 * of truth, so a sorted view can be bookmarked or shared and is reproduced
 * exactly when the URL is loaded, and Back / Forward step through changes.
 * Parameters use the names of Gafaelfawr's token listing
 * (`GET /auth/api/v1/tokens`):
 *
 * - `sort` — `username` (the default) or `created`;
 * - `order` — `asc` (the default) or `desc`.
 *
 * Each parameter is omitted from the URL while it holds its default, so the
 * default view (`sort=username`, `order=asc`) has a clean URL and
 * `?sort=created` means oldest first. A value Gafaelfawr would not accept
 * (`?sort=bogus`, `?order=sideways`) is ignored and the default applies, rather
 * than being sent on to fail as a 422.
 *
 * Every change pushes a history entry. The returned `filters` are part of the
 * listing's query key, so a change also restarts pagination at the first page.
 *
 * Uses the Next.js App Router navigation hooks (`useRouter`, `usePathname`,
 * `useSearchParams`); callers must therefore sit under a `<Suspense>`
 * boundary.
 *
 * @returns The current `filters` and a `setSort` updater.
 */
export default function useServiceTokenFilters(): UseServiceTokenFiltersReturn {
  const searchParams = useSearchParams();
  const pushQueryParams = usePushQueryParams();

  const filters = useMemo<ServiceTokenFilters>(
    () => ({
      sort:
        parseOneOf(searchParams.get('sort'), SORT_FIELDS) ??
        DEFAULT_SERVICE_TOKEN_SORT,
      order:
        parseOneOf(searchParams.get('order'), SORT_ORDERS) ??
        DEFAULT_SERVICE_TOKEN_ORDER,
    }),
    [searchParams]
  );

  // Both parameters are written in one push: setting them through two
  // separate pushes would each snapshot the same search params, and the second
  // would undo the first.
  const setSort = useCallback(
    (sort: TokenSort, order: SortOrder) => {
      pushQueryParams((params) => {
        setOrDeleteDefault(params, 'sort', sort, DEFAULT_SERVICE_TOKEN_SORT);
        setOrDeleteDefault(params, 'order', order, DEFAULT_SERVICE_TOKEN_ORDER);
      });
    },
    [pushQueryParams]
  );

  return { filters, setSort };
}
