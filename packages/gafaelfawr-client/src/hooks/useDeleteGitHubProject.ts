'use client';

/**
 * Hook for deleting a GitHub Actions token exchange project.
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';

import { DEFAULT_GAFAELFAWR_URL } from '../client';
import {
  GafaelfawrError,
  type GitHubProjectMutationError,
  toGafaelfawrErrorInfo,
} from '../errors';
import {
  deleteGitHubProjectMutationConfig,
  pruneGitHubProjectList,
} from '../mutation-options';
import { gafaelfawrKeys } from '../query-keys';

import { useGafaelfawrUrl } from './useGafaelfawrUrl';
import { useLoginInfo } from './useLoginInfo';

/**
 * Return type for useDeleteGitHubProject hook.
 */
export type UseDeleteGitHubProjectReturn = {
  /** Delete a project, revoking its outstanding tokens */
  deleteGitHubProject: (projectId: number) => Promise<void>;
  /** Whether a deletion is in progress */
  isDeleting: boolean;
  /** Error from the last attempt, with Gafaelfawr's `errorType` and `loc` */
  error: GitHubProjectMutationError | null;
  /** Reset the error state */
  reset: () => void;
};

/**
 * Delete a GitHub project.
 *
 * Requires the `admin:token` scope. On success the project is dropped at once
 * from every cached listing of the deployment, which are then invalidated so
 * they refetch, and its detail entry is removed from the cache (refetching it
 * would only 404). A 404, the project already deleted elsewhere, invalidates
 * the listings and the detail entry instead, so a listing drops the project
 * and a detail page shows it as not found without waiting for window focus;
 * any other failure invalidates nothing.
 *
 * @endpoint DELETE /auth/api/v1/github/projects/{project_id}
 *
 * @param repertoireUrl - Optional repertoire URL for service discovery
 *
 * @example
 * ```tsx
 * function DeleteButton({ projectId }: { projectId: number }) {
 *   const { deleteGitHubProject, isDeleting } = useDeleteGitHubProject();
 *
 *   return (
 *     <button
 *       onClick={() => deleteGitHubProject(projectId)}
 *       disabled={isDeleting}
 *     >
 *       Delete
 *     </button>
 *   );
 * }
 * ```
 */
export function useDeleteGitHubProject(
  repertoireUrl?: string
): UseDeleteGitHubProjectReturn {
  const gafaelfawrUrl = useGafaelfawrUrl(repertoireUrl);
  const effectiveUrl = repertoireUrl ? gafaelfawrUrl : DEFAULT_GAFAELFAWR_URL;
  const queryClient = useQueryClient();
  const { csrfToken } = useLoginInfo(repertoireUrl);

  const [error, setError] = useState<GitHubProjectMutationError | null>(null);

  const mutation = useMutation({
    mutationFn: deleteGitHubProjectMutationConfig.mutationFn,
    onSuccess: (_data, variables) => {
      const { baseUrl, projectId } = variables;

      // Gafaelfawr has deleted the project, so drop it from the cached
      // listings now rather than when their refetches land: a listing then
      // never shows (or offers to delete) a project that is gone, even one
      // opened right after deleting from the detail page. This comes before
      // the invalidations because writing a query's data clears its
      // invalidation, which an inactive listing needs to refetch when shown.
      queryClient.setQueriesData(
        { queryKey: gafaelfawrKeys.githubProjects(baseUrl) },
        (data: unknown) => pruneGitHubProjectList(data, projectId)
      );

      for (const key of deleteGitHubProjectMutationConfig.getInvalidateKeys(
        baseUrl
      )) {
        queryClient.invalidateQueries({ queryKey: key });
      }
      for (const key of deleteGitHubProjectMutationConfig.getRemoveKeys(
        baseUrl,
        projectId
      )) {
        queryClient.removeQueries({ queryKey: key });
      }
      setError(null);
    },
    onError: (err, variables) => {
      const info = toGafaelfawrErrorInfo(err);
      // A 404 means the project is already gone (or token exchange is not
      // enabled), so refetch what shows it, as on success, but without
      // pruning or removing anything: the refetches say what is there. Any
      // other failure leaves the project as it was.
      if (info.status === 404) {
        for (const key of deleteGitHubProjectMutationConfig.getNotFoundInvalidateKeys(
          variables.baseUrl,
          variables.projectId
        )) {
          queryClient.invalidateQueries({ queryKey: key });
        }
      }
      setError(info);
    },
  });

  const deleteGitHubProject = useCallback(
    async (projectId: number): Promise<void> => {
      if (!csrfToken) {
        const err: GitHubProjectMutationError = {
          status: 401,
          message: 'CSRF token not available. Please log in again.',
        };
        setError(err);
        throw new GafaelfawrError(err.message, err.status);
      }

      return mutation.mutateAsync({
        projectId,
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
    deleteGitHubProject,
    isDeleting: mutation.isPending,
    error,
    reset,
  };
}
