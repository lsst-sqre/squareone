'use client';

/**
 * Hook for listing GitHub Actions token exchange projects.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { DEFAULT_GAFAELFAWR_URL } from '../client';
import { GafaelfawrError } from '../errors';
import { gafaelfawrKeys } from '../query-keys';
import type { AuthQueryConfig } from '../query-options';
import { githubProjectsQueryOptions } from '../query-options';
import type { GitHubProject } from '../schemas';
import type { GitHubProjectFilters } from '../types';

import { useGafaelfawrUrl } from './useGafaelfawrUrl';

/**
 * Return type for useGitHubProjects hook.
 */
export type UseGitHubProjectsReturn = {
  /** The matching projects (the whole list; the API does not paginate) */
  projects: GitHubProject[] | undefined;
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
   *
   * An optional Gafaelfawr feature, so this is a "not enabled here" state
   * rather than an error worth alarming about.
   */
  isNotConfigured: boolean;
  /** Refetch the listing */
  refetch: () => void;
  /** Invalidate every project listing of this deployment */
  invalidate: () => void;
};

/**
 * List the GitHub projects registered with Gafaelfawr.
 *
 * Requires the `admin:token` scope; without it the query fails with a 403,
 * which surfaces through `error` rather than being swallowed.
 *
 * @endpoint GET /auth/api/v1/github/projects
 *
 * @param filters - Optional exact-match filters (`repository`, `username`,
 *   `template`, `requestedBy`), applied by Gafaelfawr
 * @param repertoireUrl - Optional repertoire URL for service discovery
 * @param config - Optional logging / error-reporting configuration
 *
 * @example
 * ```tsx
 * function TemplateProjects({ template }: { template: string }) {
 *   const { projects, isLoading, isNotConfigured, error } =
 *     useGitHubProjects({ template });
 *
 *   if (isLoading) return <div>Loading…</div>;
 *   if (isNotConfigured) return <div>Token exchange is not enabled here.</div>;
 *   if (error) return <div>{error.message}</div>;
 *
 *   return <ul>{projects?.map((p) => <li key={p.id}>{p.repository}</li>)}</ul>;
 * }
 * ```
 */
export function useGitHubProjects(
  filters: GitHubProjectFilters = {},
  repertoireUrl?: string,
  config?: AuthQueryConfig
): UseGitHubProjectsReturn {
  const gafaelfawrUrl = useGafaelfawrUrl(repertoireUrl);
  const effectiveUrl = repertoireUrl ? gafaelfawrUrl : DEFAULT_GAFAELFAWR_URL;
  const queryClient = useQueryClient();

  const { data, error, isPending, isLoading, refetch } = useQuery(
    githubProjectsQueryOptions(filters, effectiveUrl, config)
  );

  const invalidate = () => {
    queryClient.invalidateQueries({
      queryKey: gafaelfawrKeys.githubProjects(effectiveUrl),
    });
  };

  return {
    projects: data,
    isLoading,
    isPending,
    error: error ?? null,
    isNotConfigured:
      error instanceof GafaelfawrError && error.statusCode === 404,
    refetch,
    invalidate,
  };
}
