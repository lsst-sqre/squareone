'use client';

/**
 * Hook for creating a GitHub Actions token exchange project template.
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';

import { DEFAULT_GAFAELFAWR_URL } from '../client';
import {
  GafaelfawrError,
  type GitHubProjectTemplateMutationError,
  toGafaelfawrErrorInfo,
} from '../errors';
import { createGitHubProjectTemplateMutationConfig } from '../mutation-options';
import type {
  GitHubProjectTemplate,
  GitHubProjectTemplateCreate,
} from '../schemas';

import { useGafaelfawrUrl } from './useGafaelfawrUrl';
import { useLoginInfo } from './useLoginInfo';

/**
 * Return type for useCreateGitHubProjectTemplate hook.
 */
export type UseCreateGitHubProjectTemplateReturn = {
  /**
   * Create a template. Resolves with the created template (each owner's
   * pinned id included) and rejects with the {@link GafaelfawrError}, which
   * is also exposed as `error`.
   */
  createGitHubProjectTemplate: (
    request: GitHubProjectTemplateCreate
  ) => Promise<GitHubProjectTemplate>;
  /** Whether a creation is in progress */
  isCreating: boolean;
  /**
   * Error from the last attempt, with Gafaelfawr's `errorType` and `loc` when
   * it sent them (409 for a duplicate name, 422 `unknown_owner`,
   * `invalid_scopes` or `invalid_max_lifetime`, 502 `github_unavailable`)
   */
  error: GitHubProjectTemplateMutationError | null;
  /** Reset the error state */
  reset: () => void;
};

/**
 * Create a GitHub project template.
 *
 * Requires the `admin:token` scope. The CSRF token is sourced from
 * {@link useLoginInfo}. On success the template listing and the new
 * template's detail entry are invalidated.
 *
 * @endpoint POST /auth/api/v1/github/project-templates
 *
 * @param repertoireUrl - Optional repertoire URL for service discovery
 *
 * @example
 * ```tsx
 * function CreateTemplateButton() {
 *   const { createGitHubProjectTemplate, isCreating, error } =
 *     useCreateGitHubProjectTemplate();
 *
 *   const handleSubmit = async () => {
 *     const template = await createGitHubProjectTemplate({
 *       name: 'technote',
 *       owners: ['lsst-sqre', 'lsst-dm'],
 *       scopes: ['write:docverse'],
 *     });
 *     // navigate to the template's detail page
 *   };
 * }
 * ```
 */
export function useCreateGitHubProjectTemplate(
  repertoireUrl?: string
): UseCreateGitHubProjectTemplateReturn {
  const gafaelfawrUrl = useGafaelfawrUrl(repertoireUrl);
  const effectiveUrl = repertoireUrl ? gafaelfawrUrl : DEFAULT_GAFAELFAWR_URL;
  const queryClient = useQueryClient();
  const { csrfToken } = useLoginInfo(repertoireUrl);

  const [error, setError] = useState<GitHubProjectTemplateMutationError | null>(
    null
  );

  const mutation = useMutation({
    mutationFn: createGitHubProjectTemplateMutationConfig.mutationFn,
    onSuccess: (template, variables) => {
      for (const key of createGitHubProjectTemplateMutationConfig.getInvalidateKeys(
        variables.baseUrl,
        template.name
      )) {
        queryClient.invalidateQueries({ queryKey: key });
      }
      setError(null);
    },
    onError: (err) => {
      setError(toGafaelfawrErrorInfo(err));
    },
  });

  const createGitHubProjectTemplate = useCallback(
    async (
      request: GitHubProjectTemplateCreate
    ): Promise<GitHubProjectTemplate> => {
      if (!csrfToken) {
        const err: GitHubProjectTemplateMutationError = {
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
    createGitHubProjectTemplate,
    isCreating: mutation.isPending,
    error,
    reset,
  };
}
