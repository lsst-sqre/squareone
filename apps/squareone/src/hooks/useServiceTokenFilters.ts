import type { SortOrder, TokenSort } from '@lsst-sqre/gafaelfawr-client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useLayoutEffect, useMemo, useRef } from 'react';
import { validateBotUserFilter } from '../lib/tokens/botUserFilter';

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
  /**
   * Only list the tokens holding every one of these scopes (Gafaelfawr ANDs
   * them). Absent rather than empty when there is no scope filter.
   */
  scopes?: string[];
};

type UseServiceTokenFiltersReturn = {
  /**
   * The listing state parsed from the URL, with defaults filled in. A bot-user
   * filter is included even when invalid, so it can be shown for correction;
   * check `botUserError` before sending it to Gafaelfawr.
   */
  filters: ServiceTokenFilters;
  /**
   * Whether the URL holds a filter, as opposed to only a sort: a bot-user
   * filter (valid or not) or at least one well-formed scope.
   */
  isFiltered: boolean;
  /**
   * Why the URL's bot-user filter cannot be sent to Gafaelfawr (a hand-edited
   * URL, say), or `null` when there is no filter or it is valid.
   */
  botUserError: string | null;
  /**
   * Push a new sort into the URL (a new history entry), keeping the filters,
   * including any changed by a push still on its way.
   */
  setSort: (sort: TokenSort, order: SortOrder) => void;
  /**
   * Push a bot-user filter into the URL (a new history entry): `value` as an
   * exact username when `exact`, otherwise as a username prefix. An empty
   * `value` removes the filter. The sort and the scope filter are kept,
   * including any changed by a push still on its way.
   */
  setBotUserFilter: (value: string, exact: boolean) => void;
  /**
   * Push a scope filter into the URL (a new history entry), replacing the one
   * in place. An empty list removes the filter. The other filters and the sort
   * are kept, including any changed by a push still on its way.
   */
  setScopes: (scopes: readonly string[]) => void;
  /**
   * Remove every filter from the URL (a new history entry), keeping the sort.
   * Does nothing when there is no filter to remove, counting a filter that a
   * push still on its way adds or removes.
   */
  clearFilters: () => void;
};

/**
 * The query strings the hook's pushes have been built from and sent, tracked
 * so that each push builds on the one before it rather than on the URL, which
 * lags a push still on its way.
 */
type PushTracking = {
  /** The URL's query string as last seen. */
  committed: string;
  /**
   * The query string the next push builds on: the latest push's, or the URL's
   * once it has caught up or changed from outside.
   */
  intended: string;
  /** The pushed query strings the URL has not reached yet, oldest first. */
  inFlight: readonly string[];
};

/** Tracking with nothing in flight, building on the URL's `query`. */
function trackUrl(query: string): PushTracking {
  return { committed: query, intended: query, inFlight: [] };
}

/**
 * Follow the URL's query string to `committed`. If the URL has reached one of
 * the pushes in flight, that one and any older ones are done, and the next
 * push still builds on the latest. Anything else is a change from outside
 * (Back / Forward, a hand-edited URL), which the next push builds on instead.
 */
function followUrl(tracking: PushTracking, committed: string): PushTracking {
  if (committed === tracking.committed) {
    return tracking;
  }
  const reached = tracking.inFlight.indexOf(committed);
  if (reached === -1) {
    return trackUrl(committed);
  }
  return {
    committed,
    intended: tracking.intended,
    inFlight: tracking.inFlight.slice(reached + 1),
  };
}

/**
 * Record a push of `query`, which the next push builds on.
 *
 * Pushing the URL already in place leaves nothing in flight: Next.js drops a
 * navigation still in flight when another starts, so the earlier pushes will
 * never reach the URL, and this one does not change it. Were they kept, a
 * later Back / Forward to one of them would pass for the URL catching up, and
 * the next push would not build on it. (`ServiceTokenFilters` reasons the
 * same way about its scope selection.)
 */
function recordPush(tracking: PushTracking, query: string): PushTracking {
  return {
    committed: tracking.committed,
    intended: query,
    inFlight: query === tracking.committed ? [] : [...tracking.inFlight, query],
  };
}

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

/** The URL parameter of the scope filter, repeated once per scope. */
const SCOPE_PARAM = 'scope';

/**
 * Gafaelfawr's pattern for a scope name. A scope that fails it would be
 * rejected with a 422, so it is ignored instead.
 */
const SCOPE_REGEX = /^[a-zA-Z0-9:._-]+$/;

/**
 * Navigation options for every push: keep the scroll position, so the control
 * just used stays under the pointer once the "Service tokens" heading has
 * scrolled out of view.
 */
const KEEP_SCROLL = { scroll: false } as const;

/**
 * Every URL parameter that filters the listing (rather than sorting it), which
 * "Clear filters" removes.
 */
const FILTER_PARAMS: readonly string[] = [
  USERNAME_PARAM,
  USERNAME_PREFIX_PARAM,
  SCOPE_PARAM,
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
 * otherwise the `username_prefix`. Each is trimmed, as the "Bot user" box trims
 * an entry before applying it, so stray whitespace in a shared URL is not
 * reported as an invalid username; a parameter left empty counts as absent.
 */
function parseBotUserFilter(
  searchParams: URLSearchParams
): Pick<ServiceTokenFilters, 'username' | 'usernamePrefix'> {
  const username = searchParams.get(USERNAME_PARAM)?.trim();
  if (username) {
    return { username };
  }
  const usernamePrefix = searchParams.get(USERNAME_PREFIX_PARAM)?.trim();
  if (usernamePrefix) {
    return { usernamePrefix };
  }
  return {};
}

/**
 * The scope filter in the URL: each well-formed `scope` value once, in URL
 * order. Malformed values are dropped; with none left there is no filter.
 */
function parseScopeFilter(
  searchParams: URLSearchParams
): Pick<ServiceTokenFilters, 'scopes'> {
  const scopes = [
    ...new Set(
      searchParams
        .getAll(SCOPE_PARAM)
        .filter((scope) => SCOPE_REGEX.test(scope))
    ),
  ];
  return scopes.length > 0 ? { scopes } : {};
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
 * - `scope`, repeated — only tokens holding every one of these scopes;
 * - `sort` — `username` (the default) or `created`;
 * - `order` — `asc` (the default) or `desc`.
 *
 * Sort parameters are omitted from the URL while they hold their default, so
 * the default view (`sort=username`, `order=asc`) has a clean URL and
 * `?sort=created` means oldest first. A sort value Gafaelfawr would not accept
 * (`?sort=bogus`, `?order=sideways`) is ignored and the default applies, rather
 * than being sent on to fail as a 422; so is a `scope` value that fails
 * Gafaelfawr's scope pattern, while the well-formed scopes beside it still
 * apply. An invalid bot-user filter cannot be ignored the same way — dropping
 * the only filter on who owns a token would silently widen the list — so it is
 * kept in `filters` and reported through `botUserError` instead.
 *
 * The bot-user parameters are trimmed, as the "Bot user" box trims an entry,
 * and one left blank counts as absent, so `?username=bot-mobu%20` lists
 * `bot-mobu`'s tokens rather than reporting an invalid username.
 *
 * Every change pushes a history entry, keeping the scroll position
 * (`{ scroll: false }`) so the header, picker, or button just used stays where
 * it was. The returned `filters` are part of the listing's query key, so a
 * change also restarts pagination at the first page.
 *
 * `filters` follow the URL, which only changes once a push's navigation has
 * made its server round trip, and Next.js drops a navigation still in flight
 * when another starts. So each push is built not on the URL but on the latest
 * intended query string: the previous push's, until the URL reaches it. A
 * sort chosen and then a scope ticked before the URL moves both land, and
 * "Clear filters" decides whether there is a filter to remove the same way.
 * The URL reaching an earlier push leaves a later one to build on, while any
 * other change to the URL (Back / Forward, a hand-edited URL) is built on
 * instead, so the URL still wins whenever it moves from outside.
 *
 * Uses the Next.js App Router navigation hooks (`useRouter`, `usePathname`,
 * `useSearchParams`); callers must therefore sit under a `<Suspense>`
 * boundary.
 *
 * @returns The current `filters` and their status, and the updaters.
 */
export default function useServiceTokenFilters(): UseServiceTokenFiltersReturn {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const committed = searchParams.toString();
  const trackingRef = useRef(trackUrl(committed));

  // Follow every change to the URL, not only the latest one at the next push:
  // that is what tells Back to an earlier push apart from the URL reaching it.
  // A layout effect runs as the change is committed, so no event handler can
  // push from tracking behind the URL on screen.
  useLayoutEffect(() => {
    trackingRef.current = followUrl(trackingRef.current, committed);
  }, [committed]);

  const filters = useMemo<ServiceTokenFilters>(
    () => ({
      sort:
        parseOneOf(searchParams.get('sort'), SORT_FIELDS) ??
        DEFAULT_SERVICE_TOKEN_SORT,
      order:
        parseOneOf(searchParams.get('order'), SORT_ORDERS) ??
        DEFAULT_SERVICE_TOKEN_ORDER,
      ...parseBotUserFilter(searchParams),
      ...parseScopeFilter(searchParams),
    }),
    [searchParams]
  );

  const isFiltered =
    filters.username !== undefined ||
    filters.usernamePrefix !== undefined ||
    filters.scopes !== undefined;

  let botUserError: string | null = null;
  if (filters.username !== undefined) {
    botUserError = validateBotUserFilter(filters.username, true);
  } else if (filters.usernamePrefix !== undefined) {
    botUserError = validateBotUserFilter(filters.usernamePrefix, false);
  }

  // Push the URL `mutate` makes of a copy of the latest intended query
  // parameters, which the next push then builds on.
  const pushChange = useCallback(
    (mutate: (params: URLSearchParams) => void) => {
      const params = new URLSearchParams(trackingRef.current.intended);
      mutate(params);
      const query = params.toString();
      trackingRef.current = recordPush(trackingRef.current, query);
      router.push(query ? `${pathname}?${query}` : pathname, KEEP_SCROLL);
    },
    [router, pathname]
  );

  // Both parameters are written in one push, so the sort is never half
  // applied.
  const setSort = useCallback(
    (sort: TokenSort, order: SortOrder) => {
      pushChange((params) => {
        setOrDeleteDefault(params, 'sort', sort, DEFAULT_SERVICE_TOKEN_SORT);
        setOrDeleteDefault(params, 'order', order, DEFAULT_SERVICE_TOKEN_ORDER);
      });
    },
    [pushChange]
  );

  // Both bot-user parameters are rewritten together, so switching between
  // exact and prefix matching never leaves the other one behind.
  const setBotUserFilter = useCallback(
    (value: string, exact: boolean) => {
      pushChange((params) => {
        params.delete(USERNAME_PARAM);
        params.delete(USERNAME_PREFIX_PARAM);
        if (value) {
          params.set(exact ? USERNAME_PARAM : USERNAME_PREFIX_PARAM, value);
        }
      });
    },
    [pushChange]
  );

  const setScopes = useCallback(
    (scopes: readonly string[]) => {
      pushChange((params) => {
        params.delete(SCOPE_PARAM);
        for (const scope of scopes) {
          params.append(SCOPE_PARAM, scope);
        }
      });
    },
    [pushChange]
  );

  // Whether there is a filter to clear is decided from the latest intended
  // query string too: a filter whose push is still on its way is cleared, and
  // a clear already on its way is not pushed twice.
  const clearFilters = useCallback(() => {
    const intended = new URLSearchParams(trackingRef.current.intended);
    if (!FILTER_PARAMS.some((key) => intended.has(key))) {
      return;
    }
    pushChange((params) => {
      for (const key of FILTER_PARAMS) {
        params.delete(key);
      }
    });
  }, [pushChange]);

  return {
    filters,
    isFiltered,
    botUserError,
    setSort,
    setBotUserFilter,
    setScopes,
    clearFilters,
  };
}
