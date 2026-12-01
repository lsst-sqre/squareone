'use client';

/**
 * Hook for listing tokens across all users with pagination.
 */
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';

import { DEFAULT_GAFAELFAWR_URL } from '../client';
import type { AuthQueryConfig } from '../query-options';
import { adminTokensQueryOptions } from '../query-options';
import type { TokenInfo } from '../schemas';
import type { AdminTokenFilters } from '../types';

import { useGafaelfawrUrl } from './useGafaelfawrUrl';

/**
 * Return type for useAdminTokens hook.
 */
export type UseAdminTokensReturn = {
  /** Flattened array of all loaded tokens */
  tokens: TokenInfo[] | undefined;
  /**
   * Whether there is no listing to show yet: no `tokens` and no `error`. Set
   * from the first load until its first page arrives or it fails, including
   * while that request is paused for want of a network connection, when
   * `isLoading` is `false`. Gate a loading state on this rather than on
   * `isLoading`, or an offline first load reads as an empty listing. Not set
   * while placeholder data stands in for a new listing (`isPlaceholderData`).
   */
  isPending: boolean;
  /**
   * Whether the first load's request is in flight. Unlike `isPending`, not
   * set while that request is paused offline.
   */
  isLoading: boolean;
  /** Whether any page is currently loading */
  isFetching: boolean;
  /** Whether loading more pages */
  isLoadingMore: boolean;
  /**
   * Whether `tokens`, `totalCount`, and `hasMore` are the previous listing's,
   * kept on screen as placeholder data while a listing with new filters loads
   * its first page. `loadMore` does nothing meanwhile, since those pages are
   * about to be replaced. Always `false` on the first load, which has no
   * previous listing to show (`isPending` is `true` instead). The previous
   * listing may have been empty, so an empty `tokens` here says nothing about
   * the new listing.
   */
  isPlaceholderData: boolean;
  /**
   * Whether the loaded pages are being refetched in the background, as after a
   * delete or a creation invalidates the listing, or `refetch`. Not set by the
   * first load (`isPending`), a next-page fetch (`isLoadingMore`), or a new
   * listing loading behind placeholder data (`isPlaceholderData`). The rows
   * may be stale meanwhile: `loadMore` does nothing, since a next-page fetch
   * would cancel the refetch and append to the stale pages.
   */
  isRefetching: boolean;
  /**
   * Error if the latest fetch of the listing failed. A `GafaelfawrError`
   * carries the HTTP status in `statusCode`: 403 without `admin:token`, 405
   * (or 404) from a Gafaelfawr without the listing endpoint, 422 for
   * conflicting filters or a stale cursor.
   *
   * A failure does not always leave nothing to show. Without `tokens`, the
   * first load failed (or a new listing's, which drops the placeholder data).
   * With `tokens`, the pages already loaded are kept: either the next page
   * failed (`isLoadMoreError`; `loadMore` asks for it again) or a background
   * refetch of the loaded pages did (`refetch` repeats it). The error clears
   * once a later fetch of the listing succeeds.
   */
  error: Error | null;
  /**
   * Whether `error` is from a next-page fetch ("Load more"), with the pages
   * before it still in `tokens`. `loadMore` asks for that page again.
   */
  isLoadMoreError: boolean;
  /** Whether there are more pages to load */
  hasMore: boolean;
  /**
   * Total count of matching tokens, from the newest loaded page's
   * `X-Total-Count` header (`null` when it has none). Tokens created or
   * deleted between page fetches change the total, so the newest page's is the
   * most current.
   */
  totalCount: number | null;
  /**
   * Load the next page of results. Does nothing while any fetch of the
   * listing is in flight: the first load, a next page, a background refetch
   * (`isRefetching`), or a new listing behind placeholder data.
   */
  loadMore: () => void;
  /** Refetch all pages */
  refetch: () => void;
};

/**
 * List tokens across all users, with cursor pagination.
 *
 * Requires the `admin:token` scope; without it the query fails with a 403,
 * which surfaces through `error` rather than being swallowed. Results are
 * flattened into a single `tokens` array in the order Gafaelfawr sorted them.
 * Each distinct set of filters is a separate listing that restarts
 * pagination. Until a new listing's first page arrives, the previous
 * listing's tokens stay in place as placeholder data (`isPlaceholderData`),
 * so a table can stay mounted across a sort or filter change instead of
 * dropping back to a loading state. Until the first listing arrives,
 * `isPending` is set, even while the request waits for the network.
 *
 * @endpoint GET /auth/api/v1/tokens
 *
 * @param filters - Listing filters (token type, username or prefix, scopes,
 *   sort, order, page size)
 * @param repertoireUrl - Optional repertoire URL for service discovery
 * @param config - Optional logging / error-reporting configuration
 *
 * @example
 * ```tsx
 * function ServiceTokens() {
 *   const { tokens, isPending, error, hasMore, loadMore, totalCount } =
 *     useAdminTokens({ tokenType: 'service', sort: 'username', order: 'asc' });
 *
 *   if (isPending) return <div>Loading…</div>;
 *   if (error) return <div>{error.message}</div>;
 *
 *   return (
 *     <div>
 *       <p>Showing {tokens?.length} of {totalCount} tokens</p>
 *       <ul>{tokens?.map((t) => <li key={t.token}>{t.username}</li>)}</ul>
 *       {hasMore && <button onClick={loadMore}>Load more</button>}
 *     </div>
 *   );
 * }
 * ```
 */
export function useAdminTokens(
  filters: AdminTokenFilters = {},
  repertoireUrl?: string,
  config?: AuthQueryConfig
): UseAdminTokensReturn {
  const gafaelfawrUrl = useGafaelfawrUrl(repertoireUrl);
  const effectiveUrl = repertoireUrl ? gafaelfawrUrl : DEFAULT_GAFAELFAWR_URL;

  const {
    data,
    error,
    isPending,
    isLoading,
    isFetching,
    isFetchingNextPage,
    isFetchNextPageError,
    isPlaceholderData,
    isRefetching,
    hasNextPage,
    fetchNextPage,
    refetch,
  } = useInfiniteQuery({
    ...adminTokensQueryOptions(filters, effectiveUrl, config),
    placeholderData: keepPreviousData,
  });

  const lastPage = data?.pages[data.pages.length - 1];

  // Each page carries the total as it stood when that page was fetched, so a
  // page fetched after tokens were created or deleted carries a different one
  // from the pages before it. Read it from the newest page, or the count could
  // claim fewer tokens than are already shown.
  const totalCount = lastPage?.totalCount ?? null;

  // TanStack reads `hasNextPage` from the new listing, which has no pages
  // while the previous one stands in, so take it from the placeholder pages
  // instead: a "Load more" control stays in place rather than flickering out.
  // `loadMore` still follows `hasNextPage`, so it never fetches a page of the
  // new listing from the placeholder's cursor.
  const hasMore = isPlaceholderData
    ? (lastPage?.nextCursor ?? null) !== null
    : (hasNextPage ?? false);

  // Nothing to load while any fetch of the listing is in flight. That covers a
  // next page already on its way, and a refetch of the loaded pages (after a
  // delete, say): `fetchNextPage` would cancel that refetch and append a page
  // to the stale pages, so a deleted token would stay listed.
  const loadMore = () => {
    if (hasNextPage && !isFetching) {
      fetchNextPage();
    }
  };

  return {
    tokens: data?.pages.flatMap((page) => page.tokens),
    isPending,
    isLoading,
    isFetching,
    isLoadingMore: isFetchingNextPage,
    isPlaceholderData,
    // TanStack also counts a new listing's first load behind placeholder data
    // as a refetch; that one is reported as `isPlaceholderData` instead.
    isRefetching: isRefetching && !isPlaceholderData,
    error: error ?? null,
    isLoadMoreError: isFetchNextPageError,
    hasMore,
    totalCount,
    loadMore,
    refetch,
  };
}
