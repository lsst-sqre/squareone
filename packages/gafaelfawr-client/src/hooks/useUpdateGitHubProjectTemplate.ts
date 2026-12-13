'use client';

/**
 * Hook for changing a GitHub Actions token exchange project template.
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
  replaceGitHubProjectTemplateInList,
  updateGitHubProjectTemplateMutationConfig,
} from '../mutation-options';
import { gafaelfawrKeys } from '../query-keys';
import type {
  GitHubProjectTemplate,
  GitHubProjectTemplateUpdate,
} from '../schemas';

import { useGafaelfawrUrl } from './useGafaelfawrUrl';
import { useLoginInfo } from './useLoginInfo';

/**
 * Return type for useUpdateGitHubProjectTemplate hook.
 */
export type UseUpdateGitHubProjectTemplateReturn = {
  /**
   * Change a template. `patch` is sparse: only the fields to change, with
   * `null` clearing an optional field. Resolves with the updated template.
   */
  updateGitHubProjectTemplate: (
    name: string,
    patch: GitHubProjectTemplateUpdate
  ) => Promise<GitHubProjectTemplate>;
  /** Whether an update is in progress */
  isUpdating: boolean;
  /** Error from the last attempt, with Gafaelfawr's `errorType` and `loc` */
  error: GitHubProjectTemplateMutationError | null;
  /** Reset the error state */
  reset: () => void;
};

/**
 * Change a GitHub project template, including disabling
 * (`{ enabled: false }`, which only blocks new provisioning) and enabling it.
 *
 * Requires the `admin:token` scope. On success the updated template replaces
 * its entry in the cached listing and its own detail entry at once, and both
 * are then invalidated, so they refetch. Projects already provisioned from
 * the template are not changed, so their queries are left alone. A 404, the
 * template deleted elsewhere, invalidates the same listing and detail entry,
 * so the listing drops the template and a detail page shows it as not found
 * without waiting for window focus; any other failure invalidates nothing.
 *
 * @endpoint PATCH /auth/api/v1/github/project-templates/{name}
 *
 * @param repertoireUrl - Optional repertoire URL for service discovery
 *
 * @example
 * ```tsx
 * function DisableButton({ name }: { name: string }) {
 *   const { updateGitHubProjectTemplate, isUpdating } =
 *     useUpdateGitHubProjectTemplate();
 *
 *   return (
 *     <button
 *       onClick={() => updateGitHubProjectTemplate(name, { enabled: false })}
 *       disabled={isUpdating}
 *     >
 *       Disable
 *     </button>
 *   );
 * }
 * ```
 */
export function useUpdateGitHubProjectTemplate(
  repertoireUrl?: string
): UseUpdateGitHubProjectTemplateReturn {
  const gafaelfawrUrl = useGafaelfawrUrl(repertoireUrl);
  const effectiveUrl = repertoireUrl ? gafaelfawrUrl : DEFAULT_GAFAELFAWR_URL;
  const queryClient = useQueryClient();
  const { csrfToken } = useLoginInfo(repertoireUrl);

  const [error, setError] = useState<GitHubProjectTemplateMutationError | null>(
    null
  );

  const mutation = useMutation({
    mutationFn: updateGitHubProjectTemplateMutationConfig.mutationFn,
    onSuccess: (template, variables) => {
      // Show Gafaelfawr's answer at once, so a listing's badge and a detail
      // page follow a disable, enable or edit as the request settles rather
      // than when the refetch lands. This comes before the invalidations
      // because writing a query's data clears its invalidation.
      queryClient.setQueriesData(
        { queryKey: gafaelfawrKeys.githubProjectTemplates(variables.baseUrl) },
        (data: unknown) => replaceGitHubProjectTemplateInList(data, template)
      );
      queryClient.setQueryData(
        gafaelfawrKeys.githubProjectTemplate(variables.baseUrl, variables.name),
        template
      );

      for (const key of updateGitHubProjectTemplateMutationConfig.getInvalidateKeys(
        variables.baseUrl,
        variables.name
      )) {
        queryClient.invalidateQueries({ queryKey: key });
      }
      setError(null);
    },
    onError: (err, variables) => {
      const info = toGafaelfawrErrorInfo(err);
      // A 404 means the template is gone (or token exchange is not enabled),
      // so refetch what shows it: the listing then drops its row, and a
      // detail page shows it as not found. Any other failure leaves the
      // template as it was, so nothing is refetched.
      if (info.status === 404) {
        for (const key of updateGitHubProjectTemplateMutationConfig.getInvalidateKeys(
          variables.baseUrl,
          variables.name
        )) {
          queryClient.invalidateQueries({ queryKey: key });
        }
      }
      setError(info);
    },
  });

  const updateGitHubProjectTemplate = useCallback(
    async (
      name: string,
      patch: GitHubProjectTemplateUpdate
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
        name,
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
    updateGitHubProjectTemplate,
    isUpdating: mutation.isPending,
    error,
    reset,
  };
}
