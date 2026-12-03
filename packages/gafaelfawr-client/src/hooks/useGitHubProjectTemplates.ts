'use client';

/**
 * Hook for listing GitHub Actions token exchange project templates.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { DEFAULT_GAFAELFAWR_URL } from '../client';
import { GafaelfawrError } from '../errors';
import { gafaelfawrKeys } from '../query-keys';
import type { AuthQueryConfig } from '../query-options';
import { githubProjectTemplatesQueryOptions } from '../query-options';
import type { GitHubProjectTemplate } from '../schemas';

import { useGafaelfawrUrl } from './useGafaelfawrUrl';

/**
 * Return type for useGitHubProjectTemplates hook.
 */
export type UseGitHubProjectTemplatesReturn = {
  /** Every template (the API does not paginate) */
  templates: GitHubProjectTemplate[] | undefined;
  /** Whether the query is loading */
  isLoading: boolean;
  /** Whether the query is pending (initial load) */
  isPending: boolean;
  /**
   * Error if the query failed: a {@link GafaelfawrError} carrying the status
   * and Gafaelfawr's `errorType`, or a transport / schema error.
   */
  error: Error | null;
  /**
   * Whether Gafaelfawr answered the collection route with 404, meaning
   * GitHub Actions token exchange is not configured in this environment.
   */
  isNotConfigured: boolean;
  /** Refetch the listing */
  refetch: () => void;
  /** Invalidate the template listing of this deployment */
  invalidate: () => void;
};

/**
 * List the GitHub project templates registered with Gafaelfawr.
 *
 * Requires the `admin:token` scope; without it the query fails with a 403,
 * which surfaces through `error` rather than being swallowed.
 *
 * @endpoint GET /auth/api/v1/github/project-templates
 *
 * @param repertoireUrl - Optional repertoire URL for service discovery
 * @param config - Optional logging / error-reporting configuration
 *
 * @example
 * ```tsx
 * function TemplateSelect() {
 *   const { templates, isLoading } = useGitHubProjectTemplates();
 *   if (isLoading) return null;
 *
 *   return (
 *     <select>
 *       {templates
 *         ?.filter((t) => t.enabled)
 *         .map((t) => <option key={t.name}>{t.name}</option>)}
 *     </select>
 *   );
 * }
 * ```
 */
export function useGitHubProjectTemplates(
  repertoireUrl?: string,
  config?: AuthQueryConfig
): UseGitHubProjectTemplatesReturn {
  const gafaelfawrUrl = useGafaelfawrUrl(repertoireUrl);
  const effectiveUrl = repertoireUrl ? gafaelfawrUrl : DEFAULT_GAFAELFAWR_URL;
  const queryClient = useQueryClient();

  const { data, error, isPending, isLoading, refetch } = useQuery(
    githubProjectTemplatesQueryOptions(effectiveUrl, config)
  );

  const invalidate = () => {
    queryClient.invalidateQueries({
      queryKey: gafaelfawrKeys.githubProjectTemplates(effectiveUrl),
    });
  };

  return {
    templates: data,
    isLoading,
    isPending,
    error: error ?? null,
    isNotConfigured:
      error instanceof GafaelfawrError && error.statusCode === 404,
    refetch,
    invalidate,
  };
}
