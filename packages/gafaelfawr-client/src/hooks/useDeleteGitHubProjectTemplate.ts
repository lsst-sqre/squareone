'use client';

/**
 * Hook for deleting a GitHub Actions token exchange project template.
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';

import { DEFAULT_GAFAELFAWR_URL } from '../client';
import {
  GafaelfawrError,
  type GitHubProjectTemplateMutationError,
  toGafaelfawrErrorInfo,
} from '../errors';
import {
  deleteGitHubProjectTemplateMutationConfig,
  pruneGitHubProjectTemplateList,
} from '../mutation-options';
import { gafaelfawrKeys } from '../query-keys';

import { useGafaelfawrUrl } from './useGafaelfawrUrl';
import { useLoginInfo } from './useLoginInfo';

/**
 * Return type for useDeleteGitHubProjectTemplate hook.
 */
export type UseDeleteGitHubProjectTemplateReturn = {
  /** Delete a template */
  deleteGitHubProjectTemplate: (name: string) => Promise<void>;
  /** Whether a deletion is in progress */
  isDeleting: boolean;
  /**
   * Error from the last attempt, with Gafaelfawr's `errorType` and `loc`; a
   * 409 means projects were provisioned from the template, so it can only be
   * disabled
   */
  error: GitHubProjectTemplateMutationError | null;
  /** Reset the error state */
  reset: () => void;
};

/**
 * Delete a GitHub project template.
 *
 * Requires the `admin:token` scope. Gafaelfawr refuses with a 409 while any
 * project provisioned from the template exists. On success the template is
 * dropped at once from the cached listing, which is then invalidated so it
 * refetches, and its detail entry is removed from the cache (refetching it
 * would only 404).
 *
 * @endpoint DELETE /auth/api/v1/github/project-templates/{name}
 *
 * @param repertoireUrl - Optional repertoire URL for service discovery
 *
 * @example
 * ```tsx
 * function DeleteButton({ name }: { name: string }) {
 *   const { deleteGitHubProjectTemplate, isDeleting, error } =
 *     useDeleteGitHubProjectTemplate();
 *
 *   return (
 *     <button
 *       onClick={() => deleteGitHubProjectTemplate(name)}
 *       disabled={isDeleting}
 *     >
 *       Delete
 *     </button>
 *   );
 * }
 * ```
 */
export function useDeleteGitHubProjectTemplate(
  repertoireUrl?: string
): UseDeleteGitHubProjectTemplateReturn {
  const gafaelfawrUrl = useGafaelfawrUrl(repertoireUrl);
  const effectiveUrl = repertoireUrl ? gafaelfawrUrl : DEFAULT_GAFAELFAWR_URL;
  const queryClient = useQueryClient();
  const { csrfToken } = useLoginInfo(repertoireUrl);

  const [error, setError] = useState<GitHubProjectTemplateMutationError | null>(
    null
  );

  const mutation = useMutation({
    mutationFn: deleteGitHubProjectTemplateMutationConfig.mutationFn,
    onSuccess: (_data, variables) => {
      const { baseUrl, name } = variables;

      // Drop the template from the cached listing as soon as Gafaelfawr
      // confirms the delete, before invalidating: writing a query's data
      // clears its invalidation, which an inactive listing needs to refetch
      // when it is next shown.
      queryClient.setQueriesData(
        { queryKey: gafaelfawrKeys.githubProjectTemplates(baseUrl) },
        (data: unknown) => pruneGitHubProjectTemplateList(data, name)
      );

      for (const key of deleteGitHubProjectTemplateMutationConfig.getInvalidateKeys(
        baseUrl
      )) {
        queryClient.invalidateQueries({ queryKey: key });
      }
      for (const key of deleteGitHubProjectTemplateMutationConfig.getRemoveKeys(
        baseUrl,
        name
      )) {
        queryClient.removeQueries({ queryKey: key });
      }
      setError(null);
    },
    onError: (err) => {
      setError(toGafaelfawrErrorInfo(err));
    },
  });

  const deleteGitHubProjectTemplate = useCallback(
    async (name: string): Promise<void> => {
      if (!csrfToken) {
        const err: GitHubProjectTemplateMutationError = {
          status: 401,
          message: 'CSRF token not available. Please log in again.',
        };
        setError(err);
        throw new GafaelfawrError(err.message, err.status);
      }

      return mutation.mutateAsync({
        name,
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
    deleteGitHubProjectTemplate,
    isDeleting: mutation.isPending,
    error,
    reset,
  };
}
