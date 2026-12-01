import type { SortOrder, TokenSort } from '@lsst-sqre/gafaelfawr-client';
import { useSearchParams } from 'next/navigation';
import { useCallback, useMemo } from 'react';
import { validateBotUserFilter } from '../lib/tokens/botUserFilter';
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
  /** Only list the tokens of this exact bot username. */
  username?: string;
  /**
   * Only list the tokens whose bot username starts with this. Never set
   * together with `username`.
   */
  usernamePrefix?: string;
};

type UseServiceTokenFiltersReturn = {
  /**
   * The listing state parsed from the URL, with defaults filled in. A bot-user
   * filter is included even when invalid, so it can be shown for correction;
   * check `botUserError` before sending it to Gafaelfawr.
   */
  filters: ServiceTokenFilters;
  /** Whether the URL holds any filter (valid or not), as opposed to a sort. */
  isFiltered: boolean;
  /**
   * Why the URL's bot-user filter cannot be sent to Gafaelfawr (a hand-edited
   * URL, say), or `null` when there is no filter or it is valid.
   */
  botUserError: string | null;
  /** Push a new sort into the URL (a new history entry). */
  setSort: (sort: TokenSort, order: SortOrder) => void;
  /**
   * Push a bot-user filter into the URL (a new history entry): `value` as an
   * exact username when `exact`, otherwise as a username prefix. An empty
   * `value` removes the filter. The sort is kept.
   */
  setBotUserFilter: (value: string, exact: boolean) => void;
  /**
   * Remove every filter from the URL (a new history entry), keeping the sort.
   * Does nothing when there is no filter to remove.
   */
  clearFilters: () => void;
};

/** The default sort field: bot username. */
export const DEFAULT_SERVICE_TOKEN_SORT: TokenSort = 'username';

/** The default sort direction: ascending (A–Z, or oldest first). */
export const DEFAULT_SERVICE_TOKEN_ORDER: SortOrder = 'asc';

/** The sort fields Gafaelfawr's token listing accepts. */
const SORT_FIELDS: readonly TokenSort[] = ['username', 'created'];

/** The sort directions Gafaelfawr's token listing accepts. */
const SORT_ORDERS: readonly SortOrder[] = ['asc', 'desc'];

/** The URL parameter of the exact bot-username filter. */
const USERNAME_PARAM = 'username';

/** The URL parameter of the bot-username prefix filter. */
const USERNAME_PREFIX_PARAM = 'username_prefix';

/**
 * Every URL parameter that filters the listing (rather than sorting it), which
 * "Clear filters" removes.
 */
const FILTER_PARAMS: readonly string[] = [
  USERNAME_PARAM,
  USERNAME_PREFIX_PARAM,
];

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
 * The bot-user filter in the URL: the exact `username` if it is there,
 * otherwise the `username_prefix`. Empty parameters count as absent.
 */
function parseBotUserFilter(
  searchParams: URLSearchParams
): Pick<ServiceTokenFilters, 'username' | 'usernamePrefix'> {
  const username = searchParams.get(USERNAME_PARAM);
  if (username) {
    return { username };
  }
  const usernamePrefix = searchParams.get(USERNAME_PREFIX_PARAM);
  if (usernamePrefix) {
    return { usernamePrefix };
  }
  return {};
}

/**
 * Manage the `/admin/service-tokens` listing state via the URL query string.
 *
 * Modeled on {@link useAdminNotificationFilters}: the URL is the single source
 * of truth, so a filtered or sorted view can be bookmarked or shared and is
 * reproduced exactly when the URL is loaded, and Back / Forward step through
 * changes. Parameters use the names of Gafaelfawr's token listing
 * (`GET /auth/api/v1/tokens`):
 *
 * - `username` — only this exact bot username;
 * - `username_prefix` — only bot usernames starting with this (ignored when
 *   `username` is also given, which Gafaelfawr would reject as conflicting);
 * - `sort` — `username` (the default) or `created`;
 * - `order` — `asc` (the default) or `desc`.
 *
 * Sort parameters are omitted from the URL while they hold their default, so
 * the default view (`sort=username`, `order=asc`) has a clean URL and
 * `?sort=created` means oldest first. A sort value Gafaelfawr would not accept
 * (`?sort=bogus`, `?order=sideways`) is ignored and the default applies, rather
 * than being sent on to fail as a 422. An invalid bot-user filter cannot be
 * ignored the same way — dropping it would silently widen the list — so it is
 * kept in `filters` and reported through `botUserError` instead.
 *
 * Every change pushes a history entry. The returned `filters` are part of the
 * listing's query key, so a change also restarts pagination at the first page.
 *
 * Uses the Next.js App Router navigation hooks (`useRouter`, `usePathname`,
 * `useSearchParams`); callers must therefore sit under a `<Suspense>`
 * boundary.
 *
 * @returns The current `filters` and their status, and the updaters.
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
      ...parseBotUserFilter(searchParams),
    }),
    [searchParams]
  );

  const isFiltered =
    filters.username !== undefined || filters.usernamePrefix !== undefined;

  let botUserError: string | null = null;
  if (filters.username !== undefined) {
    botUserError = validateBotUserFilter(filters.username, true);
  } else if (filters.usernamePrefix !== undefined) {
    botUserError = validateBotUserFilter(filters.usernamePrefix, false);
  }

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

  // Both bot-user parameters are rewritten together, so switching between
  // exact and prefix matching never leaves the other one behind.
  const setBotUserFilter = useCallback(
    (value: string, exact: boolean) => {
      pushQueryParams((params) => {
        params.delete(USERNAME_PARAM);
        params.delete(USERNAME_PREFIX_PARAM);
        if (value) {
          params.set(exact ? USERNAME_PARAM : USERNAME_PREFIX_PARAM, value);
        }
      });
    },
    [pushQueryParams]
  );

  const clearFilters = useCallback(() => {
    if (!FILTER_PARAMS.some((key) => searchParams.has(key))) {
      return;
    }
    pushQueryParams((params) => {
      for (const key of FILTER_PARAMS) {
        params.delete(key);
      }
    });
  }, [pushQueryParams, searchParams]);

  return {
    filters,
    isFiltered,
    botUserError,
    setSort,
    setBotUserFilter,
    clearFilters,
  };
}
