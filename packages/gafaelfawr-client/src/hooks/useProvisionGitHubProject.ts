'use client';

/**
 * Hook for provisioning a GitHub Actions token exchange project from a
 * template.
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';

import { DEFAULT_GAFAELFAWR_URL } from '../client';
import {
  GafaelfawrError,
  type GitHubProjectMutationError,
  toGafaelfawrErrorInfo,
} from '../errors';
import { provisionGitHubProjectMutationConfig } from '../mutation-options';
import type { GitHubProjectProvision } from '../schemas';
import type { GitHubProjectProvisionResult } from '../types';

import { useGafaelfawrUrl } from './useGafaelfawrUrl';
import { useLoginInfo } from './useLoginInfo';

/**
 * Return type for useProvisionGitHubProject hook.
 */
export type UseProvisionGitHubProjectReturn = {
  /**
   * Provision a project from the named template. Resolves with the project
   * and `created`: `true` for a new project (201), `false` when one for this
   * repository was already provisioned from the template (200), which is a
   * success, not an error. Rejects with the {@link GafaelfawrError}, which is
   * also exposed as `error`.
   */
  provisionGitHubProject: (
    templateName: string,
    request: GitHubProjectProvision
  ) => Promise<GitHubProjectProvisionResult>;
  /** Whether provisioning is in progress */
  isProvisioning: boolean;
  /**
   * Error from the last attempt, with Gafaelfawr's `errorType` and `loc` when
   * it sent them (409 `template_disabled`, `github_project_overlap` or
   * `duplicate_username`; 422 `unknown_repository`, `repository_not_allowed`
   * or `invalid_username`; 502 `github_unavailable`)
   */
  error: GitHubProjectMutationError | null;
  /** Reset the error state */
  reset: () => void;
};

/**
 * Provision a GitHub project from a template.
 *
 * Requires the `admin:token` scope (or `admin:github-oidc-provision`). The
 * CSRF token is sourced from {@link useLoginInfo}. On success every project
 * listing of the deployment and the project's detail entry are invalidated,
 * whether the project was new or already existed.
 *
 * @endpoint POST /auth/api/v1/github/project-templates/{name}/projects
 *
 * @param repertoireUrl - Optional repertoire URL for service discovery
 *
 * @example
 * ```tsx
 * function ProvisionButton({ template }: { template: string }) {
 *   const { provisionGitHubProject, isProvisioning } =
 *     useProvisionGitHubProject();
 *
 *   const handleSubmit = async () => {
 *     const { project, created } = await provisionGitHubProject(template, {
 *       repository: 'lsst-sqre/sqr-120',
 *     });
 *     // say whether the project already existed, then show it
 *   };
 * }
 * ```
 */
export function useProvisionGitHubProject(
  repertoireUrl?: string
): UseProvisionGitHubProjectReturn {
  const gafaelfawrUrl = useGafaelfawrUrl(repertoireUrl);
  const effectiveUrl = repertoireUrl ? gafaelfawrUrl : DEFAULT_GAFAELFAWR_URL;
  const queryClient = useQueryClient();
  const { csrfToken } = useLoginInfo(repertoireUrl);

  const [error, setError] = useState<GitHubProjectMutationError | null>(null);

  const mutation = useMutation({
    mutationFn: provisionGitHubProjectMutationConfig.mutationFn,
    onSuccess: (result, variables) => {
      for (const key of provisionGitHubProjectMutationConfig.getInvalidateKeys(
        variables.baseUrl,
        result.project.id
      )) {
        queryClient.invalidateQueries({ queryKey: key });
      }
      setError(null);
    },
    onError: (err) => {
      setError(toGafaelfawrErrorInfo(err));
    },
  });

  const provisionGitHubProject = useCallback(
    async (
      templateName: string,
      request: GitHubProjectProvision
    ): Promise<GitHubProjectProvisionResult> => {
      if (!csrfToken) {
        const err: GitHubProjectMutationError = {
          status: 401,
          message: 'CSRF token not available. Please log in again.',
        };
        setError(err);
        throw new GafaelfawrError(err.message, err.status);
      }

      return mutation.mutateAsync({
        templateName,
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
    provisionGitHubProject,
    isProvisioning: mutation.isPending,
    error,
    reset,
  };
}
