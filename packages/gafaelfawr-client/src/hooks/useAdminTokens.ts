'use client';

/**
 * Hook for listing tokens across all users with pagination.
 */
import { useInfiniteQuery } from '@tanstack/react-query';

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
  /** Whether the initial query is loading */
  isLoading: boolean;
  /** Whether any page is currently loading */
  isFetching: boolean;
  /** Whether loading more pages */
  isLoadingMore: boolean;
  /**
   * Error if the query failed. A `GafaelfawrError` carries the HTTP status in
   * `statusCode`: 403 without `admin:token`, 405 (or 404) from a Gafaelfawr
   * without the listing endpoint, 422 for conflicting filters or a stale
   * cursor.
   */
  error: Error | null;
  /** Whether there are more pages to load */
  hasMore: boolean;
  /** Total count of matching tokens (from X-Total-Count header, may be null) */
  totalCount: number | null;
  /** Load the next page of results */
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
 * pagination.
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
 *   const { tokens, isLoading, error, hasMore, loadMore, totalCount } =
 *     useAdminTokens({ tokenType: 'service', sort: 'username', order: 'asc' });
 *
 *   if (isLoading) return <div>Loading…</div>;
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
    isLoading,
    isFetching,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refetch,
  } = useInfiniteQuery(adminTokensQueryOptions(filters, effectiveUrl, config));

  // Every page carries the same total, so read it from the first.
  const totalCount = data?.pages[0]?.totalCount ?? null;

  const loadMore = () => {
    if (hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  };

  return {
    tokens: data?.pages.flatMap((page) => page.tokens),
    isLoading,
    isFetching,
    isLoadingMore: isFetchingNextPage,
    error: error ?? null,
    hasMore: hasNextPage ?? false,
    totalCount,
    loadMore,
    refetch,
  };
}
