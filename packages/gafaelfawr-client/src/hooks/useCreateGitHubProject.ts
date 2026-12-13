'use client';

/**
 * Hook for registering a GitHub Actions token exchange project directly.
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';

import { DEFAULT_GAFAELFAWR_URL } from '../client';
import {
  GafaelfawrError,
  type GitHubProjectMutationError,
  toGafaelfawrErrorInfo,
} from '../errors';
import { createGitHubProjectMutationConfig } from '../mutation-options';
import type { GitHubProject, GitHubProjectCreate } from '../schemas';

import { useGafaelfawrUrl } from './useGafaelfawrUrl';
import { useLoginInfo } from './useLoginInfo';

/**
 * Return type for useCreateGitHubProject hook.
 */
export type UseCreateGitHubProjectReturn = {
  /**
   * Register a project. Resolves with the created project (its derived bot
   * username and pinned GitHub ids included) and rejects with the
   * {@link GafaelfawrError}, which is also exposed as `error`.
   */
  createGitHubProject: (request: GitHubProjectCreate) => Promise<GitHubProject>;
  /** Whether a creation is in progress */
  isCreating: boolean;
  /**
   * Error from the last attempt, with Gafaelfawr's `errorType` and `loc` when
   * it sent them (409 `github_project_overlap`, 422 `unknown_repository`,
   * 502 `github_unavailable`, …)
   */
  error: GitHubProjectMutationError | null;
  /** Reset the error state */
  reset: () => void;
};

/**
 * Register a GitHub project directly (not from a template).
 *
 * Requires the `admin:token` scope. The CSRF token is sourced from
 * {@link useLoginInfo}. On success every project listing of the deployment
 * and the new project's detail entry are invalidated.
 *
 * @endpoint POST /auth/api/v1/github/projects
 *
 * @param repertoireUrl - Optional repertoire URL for service discovery
 *
 * @example
 * ```tsx
 * function RegisterButton() {
 *   const { createGitHubProject, isCreating, error } = useCreateGitHubProject();
 *
 *   const handleSubmit = async () => {
 *     const project = await createGitHubProject({
 *       repository: 'lsst-sqre/sqr-120',
 *       scopes: ['exec:linkcheck'],
 *       max_lifetime: 3600,
 *     });
 *     // navigate to the project's detail page
 *   };
 * }
 * ```
 */
export function useCreateGitHubProject(
  repertoireUrl?: string
): UseCreateGitHubProjectReturn {
  const gafaelfawrUrl = useGafaelfawrUrl(repertoireUrl);
  const effectiveUrl = repertoireUrl ? gafaelfawrUrl : DEFAULT_GAFAELFAWR_URL;
  const queryClient = useQueryClient();
  const { csrfToken } = useLoginInfo(repertoireUrl);

  const [error, setError] = useState<GitHubProjectMutationError | null>(null);

  const mutation = useMutation({
    mutationFn: createGitHubProjectMutationConfig.mutationFn,
    onSuccess: (project, variables) => {
      for (const key of createGitHubProjectMutationConfig.getInvalidateKeys(
        variables.baseUrl,
        project.id
      )) {
        queryClient.invalidateQueries({ queryKey: key });
      }
      setError(null);
    },
    onError: (err) => {
      setError(toGafaelfawrErrorInfo(err));
    },
  });

  const createGitHubProject = useCallback(
    async (request: GitHubProjectCreate): Promise<GitHubProject> => {
      if (!csrfToken) {
        const err: GitHubProjectMutationError = {
          status: 401,
          message: 'CSRF token not available. Please log in again.',
        };
        setError(err);
        throw new GafaelfawrError(err.message, err.status);
      }

      return mutation.mutateAsync({
        request,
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
    createGitHubProject,
    isCreating: mutation.isPending,
    error,
    reset,
  };
}
