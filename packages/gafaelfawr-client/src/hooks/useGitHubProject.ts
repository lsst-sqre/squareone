'use client';

/**
 * Hook for fetching a single GitHub Actions token exchange project.
 */
import { useQuery } from '@tanstack/react-query';

import { DEFAULT_GAFAELFAWR_URL } from '../client';
import { GafaelfawrError } from '../errors';
import type { GitHubProjectQueryConfig } from '../query-options';
import { githubProjectQueryOptions } from '../query-options';
import type { GitHubProject } from '../schemas';

import { useGafaelfawrUrl } from './useGafaelfawrUrl';

/**
 * Return type for useGitHubProject hook.
 */
export type UseGitHubProjectReturn = {
  /** The project, or undefined while loading / on failure */
  project: GitHubProject | undefined;
  /** Whether the query is loading */
  isLoading: boolean;
  /** Whether the query is pending (initial load) */
  isPending: boolean;
  /** Error if the query failed */
  error: Error | null;
  /** Whether the failure was a 404: no project with this id */
  isNotFound: boolean;
  /** Refetch the project */
  refetch: () => void;
};

/**
 * Fetch a single GitHub project.
 *
 * The query stays disabled until a valid project id (a positive integer) is
 * supplied, so a detail page may call it before its route params resolve; a
 * page should present an id that does not parse as one as not found itself.
 *
 * A caller that needs to stop fetching a project it still wants on screen
 * (one whose delete is in flight, say) passes `config.enabled: false` rather
 * than dropping the id, which keeps the cached project in place.
 *
 * @endpoint GET /auth/api/v1/github/projects/{project_id}
 *
 * @param projectId - Gafaelfawr's numeric project id
 * @param repertoireUrl - Optional repertoire URL for service discovery
 * @param config - Optional logging / error-reporting configuration, plus an
 *   optional `enabled` gate on fetching
 *
 * @example
 * ```tsx
 * function GitHubProjectDetail({ projectId }: { projectId: number }) {
 *   const { project, isLoading, isNotFound } = useGitHubProject(projectId);
 *
 *   if (isLoading) return <div>Loading…</div>;
 *   if (isNotFound) return <div>No such project.</div>;
 *
 *   return <h1>{project?.repository}</h1>;
 * }
 * ```
 */
export function useGitHubProject(
  projectId: number | undefined,
  repertoireUrl?: string,
  config?: GitHubProjectQueryConfig
): UseGitHubProjectReturn {
  const gafaelfawrUrl = useGafaelfawrUrl(repertoireUrl);
  const effectiveUrl = repertoireUrl ? gafaelfawrUrl : DEFAULT_GAFAELFAWR_URL;

  const { data, error, isPending, isLoading, refetch } = useQuery(
    githubProjectQueryOptions(projectId, effectiveUrl, config)
  );

  return {
    project: data,
    isLoading,
    isPending,
    error: error ?? null,
    isNotFound: error instanceof GafaelfawrError && error.statusCode === 404,
    refetch,
  };
}
