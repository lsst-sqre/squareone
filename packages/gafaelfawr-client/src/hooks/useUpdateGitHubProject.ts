'use client';

/**
 * Hook for changing a GitHub Actions token exchange project.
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
  replaceGitHubProjectInList,
  updateGitHubProjectMutationConfig,
} from '../mutation-options';
import { gafaelfawrKeys } from '../query-keys';
import type { GitHubProject, GitHubProjectUpdate } from '../schemas';

import { useGafaelfawrUrl } from './useGafaelfawrUrl';
import { useLoginInfo } from './useLoginInfo';

/**
 * Return type for useUpdateGitHubProject hook.
 */
export type UseUpdateGitHubProjectReturn = {
  /**
   * Change a project. `patch` is sparse: only the fields to change, with
   * `null` clearing an optional field (and `username: null` re-deriving the
   * bot username). Resolves with the updated project.
   */
  updateGitHubProject: (
    projectId: number,
    patch: GitHubProjectUpdate
  ) => Promise<GitHubProject>;
  /** Whether an update is in progress */
  isUpdating: boolean;
  /** Error from the last attempt, with Gafaelfawr's `errorType` and `loc` */
  error: GitHubProjectMutationError | null;
  /** Reset the error state */
  reset: () => void;
};

/**
 * Change a GitHub project, including disabling (`{ enabled: false }`, which
 * revokes its outstanding tokens) and enabling it.
 *
 * Requires the `admin:token` scope. On success the updated project replaces
 * its entry in every cached listing of the deployment and its own detail
 * entry at once, and those listings and the detail entry are then
 * invalidated, so they refetch. A 404, the project deleted elsewhere,
 * invalidates the same listings and detail entry, so a listing drops the
 * project and a detail page shows it as not found without waiting for window
 * focus; any other failure invalidates nothing.
 *
 * @endpoint PATCH /auth/api/v1/github/projects/{project_id}
 *
 * @param repertoireUrl - Optional repertoire URL for service discovery
 *
 * @example
 * ```tsx
 * function EnableButton({ project }: { project: GitHubProject }) {
 *   const { updateGitHubProject, isUpdating, error } = useUpdateGitHubProject();
 *
 *   return (
 *     <button
 *       onClick={() => updateGitHubProject(project.id, { enabled: true })}
 *       disabled={isUpdating}
 *     >
 *       Enable
 *     </button>
 *   );
 * }
 * ```
 */
export function useUpdateGitHubProject(
  repertoireUrl?: string
): UseUpdateGitHubProjectReturn {
  const gafaelfawrUrl = useGafaelfawrUrl(repertoireUrl);
  const effectiveUrl = repertoireUrl ? gafaelfawrUrl : DEFAULT_GAFAELFAWR_URL;
  const queryClient = useQueryClient();
  const { csrfToken } = useLoginInfo(repertoireUrl);

  const [error, setError] = useState<GitHubProjectMutationError | null>(null);

  const mutation = useMutation({
    mutationFn: updateGitHubProjectMutationConfig.mutationFn,
    onSuccess: (project, variables) => {
      // Show Gafaelfawr's answer in the cached listings at once, so a row
      // disabled or enabled from a listing changes as the request settles
      // rather than when the refetch lands. This comes before the
      // invalidations because writing a query's data clears its
      // invalidation, which the listings still need to pick up anything else
      // that changed.
      queryClient.setQueriesData(
        { queryKey: gafaelfawrKeys.githubProjects(variables.baseUrl) },
        (data: unknown) => replaceGitHubProjectInList(data, project)
      );
      // Likewise the project's own detail entry, so a detail page that made
      // the change shows Gafaelfawr's answer (a new status, a re-derived bot
      // username) at once.
      queryClient.setQueryData(
        gafaelfawrKeys.githubProject(variables.baseUrl, variables.projectId),
        project
      );

      for (const key of updateGitHubProjectMutationConfig.getInvalidateKeys(
        variables.baseUrl,
        variables.projectId
      )) {
        queryClient.invalidateQueries({ queryKey: key });
      }
      setError(null);
    },
    onError: (err, variables) => {
      const info = toGafaelfawrErrorInfo(err);
      // A 404 means the project is gone (or token exchange is not enabled),
      // so refetch what shows it: a listing then drops its row, and a detail
      // page shows it as not found. Any other failure leaves the project as
      // it was, so nothing is refetched.
      if (info.status === 404) {
        for (const key of updateGitHubProjectMutationConfig.getInvalidateKeys(
          variables.baseUrl,
          variables.projectId
        )) {
          queryClient.invalidateQueries({ queryKey: key });
        }
      }
      setError(info);
    },
  });

  const updateGitHubProject = useCallback(
    async (
      projectId: number,
      patch: GitHubProjectUpdate
    ): Promise<GitHubProject> => {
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
        patch,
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
    updateGitHubProject,
    isUpdating: mutation.isPending,
    error,
    reset,
  };
}
