'use client';

/**
 * Hook for deleting (revoking) user tokens.
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';

import { DEFAULT_GAFAELFAWR_URL } from '../client';
import { GafaelfawrError, type TokenDeletionError } from '../errors';
import {
  deleteTokenMutationConfig,
  pruneAdminTokenListing,
  pruneTokenList,
} from '../mutation-options';
import { gafaelfawrKeys } from '../query-keys';

import { useGafaelfawrUrl } from './useGafaelfawrUrl';
import { useLoginInfo } from './useLoginInfo';

/**
 * The longest, in milliseconds, that {@link useDeleteToken} waits after a
 * successful delete for the token queries it invalidates to refetch.
 *
 * A refetch that lands within it is waited for, so a confirmation that closes
 * when `deleteToken` resolves usually closes over a list Gafaelfawr has just
 * sent. One still pending or retrying when it passes (a listing that
 * Gafaelfawr answers with a 502 is retried after 1, 2, and 4 seconds, say) is
 * left running: the cached lists already lack the token, since the delete
 * removed it from them before invalidating them, and the list takes
 * Gafaelfawr's answer when the refetch lands. A failure is reported through
 * the failing query's own `error`.
 */
export const DELETE_TOKEN_REFETCH_WAIT_MS = 3000;

/**
 * Wait for `work` to settle, but for no longer than `ms` milliseconds, and no
 * longer than until `signal` aborts.
 *
 * The returned promise resolves, and never rejects, once `work` settles either
 * way, the bound passes, or `signal` aborts, whichever is first; it resolves
 * at once if `signal` has already aborted. `work` itself is not cancelled,
 * and the timer is cleared as soon as the wait ends.
 */
function settleWithin(
  work: Promise<unknown>,
  ms: number,
  signal: AbortSignal | null
): Promise<void> {
  if (signal?.aborted) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const stop = () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', stop);
      resolve();
    };
    const timer = setTimeout(stop, ms);
    signal?.addEventListener('abort', stop);
    work.then(stop, stop);
  });
}

/**
 * Return type for useDeleteToken hook.
 */
export type UseDeleteTokenReturn = {
  /**
   * Delete a token. As soon as Gafaelfawr has deleted it, the token leaves
   * the cached lists that held it (the owner's token list and the admin
   * listings, whose counts drop by one), and those lists and the token history
   * are refetched. Resolves once the active ones have refetched, so a caller
   * that closes a dialog on resolution usually closes it over a list
   * Gafaelfawr has just sent. The wait for the refetches is bounded by
   * {@link DELETE_TOKEN_REFETCH_WAIT_MS}: if they are still pending or
   * retrying then, it resolves anyway and leaves them running, over lists
   * that already lack the token, which take Gafaelfawr's answer when the
   * refetches land. A failed refetch does not reject it, and leaves the token
   * out of the lists. A failed delete changes no cached list.
   */
  deleteToken: (username: string, tokenKey: string) => Promise<void>;
  /**
   * Whether a deletion, or the wait for the refetch that follows it (for at
   * most {@link DELETE_TOKEN_REFETCH_WAIT_MS}), is in progress
   */
  isDeleting: boolean;
  /** Error from the last deletion attempt */
  error: TokenDeletionError | null;
  /** Reset the error state */
  reset: () => void;
};

/**
 * Hook for deleting (revoking) user tokens.
 *
 * Automatically handles CSRF token retrieval and cache updates. Once
 * Gafaelfawr has deleted the token, it is removed from the cached lists that
 * hold it: the owner's token list and every admin token listing, whose pages
 * each lower their known `totalCount` by one (the pages and their cursors are
 * kept, so a paged listing reads one short of a full page until it is
 * refetched). A list without the token is left as it was. Removing it then is
 * not an optimistic update: it follows Gafaelfawr's confirmation, so there is
 * nothing to roll back, and a failed delete changes no cached list. A row
 * therefore leaves the list as soon as the delete succeeds, and no list keeps
 * offering to delete a token that is already gone, however long its refetch
 * takes or if it fails.
 *
 * The delete then refreshes the owner's token list, the token history, and
 * every admin token listing. Their refetches start from the pruned lists, and
 * one already in flight is restarted, so an answer from before the delete
 * cannot bring the token back. `deleteToken` resolves, and `isDeleting`
 * clears, once the active ones among those queries have refetched, so a
 * confirmation that waits for it usually closes over a list Gafaelfawr has
 * just sent. The wait is bounded by {@link DELETE_TOKEN_REFETCH_WAIT_MS} (3
 * seconds), so a refetch that is slow or retrying after a failure cannot hold
 * a confirmation open: at the bound `deleteToken` resolves and the refetch
 * carries on in the background. A refetch that fails still lets `deleteToken`
 * resolve; the failing query reports it through its own `error`, and keeps
 * the pruned list. If the hook unmounts while waiting, the wait ends at once.
 * The token is named by its owner's username, so a token admin
 * (`admin:token`) can revoke another user's token, such as a bot user's
 * service token, the same way.
 *
 * @endpoint DELETE /auth/api/v1/users/{username}/tokens/{key}
 *
 * @param repertoireUrl - Optional repertoire URL for service discovery
 *
 * @example
 * ```tsx
 * function TokenRow({ token, username }: Props) {
 *   const { deleteToken, isDeleting, error } = useDeleteToken();
 *
 *   const handleDelete = async () => {
 *     if (confirm('Are you sure?')) {
 *       try {
 *         await deleteToken(username, token.token);
 *       } catch (err) {
 *         // Error is available in the `error` return value
 *       }
 *     }
 *   };
 *
 *   return (
 *     <tr>
 *       <td>{token.token_name ?? token.token}</td>
 *       <td>
 *         <button onClick={handleDelete} disabled={isDeleting}>
 *           {isDeleting ? 'Deleting...' : 'Delete'}
 *         </button>
 *         {error && <span className="error">{error.message}</span>}
 *       </td>
 *     </tr>
 *   );
 * }
 * ```
 */
export function useDeleteToken(repertoireUrl?: string): UseDeleteTokenReturn {
  const gafaelfawrUrl = useGafaelfawrUrl(repertoireUrl);
  const effectiveUrl = repertoireUrl ? gafaelfawrUrl : DEFAULT_GAFAELFAWR_URL;
  const queryClient = useQueryClient();
  const { csrfToken } = useLoginInfo(repertoireUrl);

  const [error, setError] = useState<TokenDeletionError | null>(null);

  // Aborted when the hook unmounts. A delete still waiting for its refetches
  // then stops waiting, clearing its timer, and one that returns afterwards
  // does not start: nobody is left to close a dialog over the refreshed list.
  const mountSignal = useRef<AbortSignal | null>(null);
  useEffect(() => {
    const mount = new AbortController();
    mountSignal.current = mount.signal;
    return () => mount.abort();
  }, []);

  const mutation = useMutation({
    mutationFn: deleteTokenMutationConfig.mutationFn,
    onSuccess: (_data, variables) => {
      const { username, tokenKey } = variables;

      // Gafaelfawr has deleted the token, so drop it from the cached lists
      // showing it now, rather than when their refetches land: a list then
      // never offers to delete a token that is already gone, even if its
      // refetch outlasts the wait below or fails. A list without the token is
      // left alone (the updaters return `undefined`), keeping its data and
      // error. This comes before the invalidations because writing a query's
      // data clears its invalidation, which an inactive list needs to refetch
      // when it is next shown. The invalidations then restart any refetch
      // already in flight, whose answer could predate the delete.
      queryClient.setQueriesData(
        { queryKey: gafaelfawrKeys.adminTokens() },
        (data: unknown) => pruneAdminTokenListing(data, username, tokenKey)
      );
      queryClient.setQueryData(gafaelfawrKeys.tokensList(username), (data) =>
        pruneTokenList(data, username, tokenKey)
      );

      // Invalidate token list and history caches. Each invalidation refetches
      // the active queries under its key, and its promise settles once they
      // have; a failed refetch resolves it too (it is reported through that
      // query's own `error`), so it never turns a successful delete into a
      // rejection.
      const keysToInvalidate = deleteTokenMutationConfig.getInvalidateKeys(
        variables.username,
        variables.tokenKey
      );
      const refetches = keysToInvalidate.map((key) =>
        queryClient.invalidateQueries({ queryKey: key })
      );

      // Remove deleted token detail from cache
      const keysToRemove = deleteTokenMutationConfig.getRemoveKeys(
        variables.username,
        variables.tokenKey
      );
      keysToRemove.forEach((key) => {
        queryClient.removeQueries({ queryKey: key });
      });

      setError(null);

      // Returning the wait keeps the mutation pending, and `deleteToken`
      // unresolved, until the lists have refetched, but only up to the bound:
      // a refetch still retrying then carries on in the background, over
      // lists already without the token, rather than holding a confirmation
      // dialog open.
      return settleWithin(
        Promise.all(refetches),
        DELETE_TOKEN_REFETCH_WAIT_MS,
        mountSignal.current
      );
    },
    onError: (err) => {
      // Format error for display
      if (err instanceof GafaelfawrError) {
        setError({
          status: err.statusCode ?? 500,
          message: err.message,
          details: err.details,
        });
      } else {
        setError({
          status: 0,
          message: err instanceof Error ? err.message : 'Network error',
        });
      }
    },
  });

  const deleteToken = useCallback(
    async (username: string, tokenKey: string): Promise<void> => {
      if (!csrfToken) {
        const err: TokenDeletionError = {
          status: 401,
          message: 'CSRF token not available. Please log in again.',
        };
        setError(err);
        throw new GafaelfawrError(err.message, err.status);
      }

      return mutation.mutateAsync({
        username,
        tokenKey,
        csrfToken,
        baseUrl: effectiveUrl,
      });
    },
    [csrfToken, effectiveUrl, mutation]
  );

  const reset = useCallback(() => {
    setError(null);
    mutation.reset();
  }, [mutation]);

  return {
    deleteToken,
    isDeleting: mutation.isPending,
    error,
    reset,
  };
}
