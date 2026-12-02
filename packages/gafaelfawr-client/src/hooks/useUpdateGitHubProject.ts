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
import { updateGitHubProjectMutationConfig } from '../mutation-options';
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
 * Requires the `admin:token` scope. Invalidates every project listing of the
 * deployment and the project's detail entry on success, so both refetch.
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
    onSuccess: (_project, variables) => {
      for (const key of updateGitHubProjectMutationConfig.getInvalidateKeys(
        variables.baseUrl,
        variables.projectId
      )) {
        queryClient.invalidateQueries({ queryKey: key });
      }
      setError(null);
    },
    onError: (err) => {
      setError(toGafaelfawrErrorInfo(err));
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
