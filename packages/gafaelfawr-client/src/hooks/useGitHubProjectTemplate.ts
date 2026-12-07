'use client';

/**
 * Hook for fetching a single GitHub Actions token exchange project template.
 */
import { useQuery } from '@tanstack/react-query';

import { DEFAULT_GAFAELFAWR_URL } from '../client';
import { GafaelfawrError } from '../errors';
import type { GitHubProjectTemplateQueryConfig } from '../query-options';
import { githubProjectTemplateQueryOptions } from '../query-options';
import type { GitHubProjectTemplate } from '../schemas';

import { useGafaelfawrUrl } from './useGafaelfawrUrl';

/**
 * Return type for useGitHubProjectTemplate hook.
 */
export type UseGitHubProjectTemplateReturn = {
  /** The template, or undefined while loading / on failure */
  template: GitHubProjectTemplate | undefined;
  /** Whether the query is loading */
  isLoading: boolean;
  /** Whether the query is pending (initial load) */
  isPending: boolean;
  /** Error if the query failed */
  error: Error | null;
  /** Whether the failure was a 404: no template with this name */
  isNotFound: boolean;
  /** Refetch the template */
  refetch: () => void;
};

/**
 * Fetch a single GitHub project template by name.
 *
 * The query stays disabled until a template name is supplied, so a detail
 * page may call it before its route params resolve. A caller that needs to
 * stop fetching a template it still wants on screen (one whose delete is in
 * flight, say) passes `config.enabled: false` rather than dropping the name,
 * which keeps the cached template in place.
 *
 * @endpoint GET /auth/api/v1/github/project-templates/{name}
 *
 * @param name - The template's name (its key)
 * @param repertoireUrl - Optional repertoire URL for service discovery
 * @param config - Optional logging / error-reporting configuration, plus an
 *   optional `enabled` gate on fetching
 *
 * @example
 * ```tsx
 * function TemplateDetail({ name }: { name: string }) {
 *   const { template, isLoading, isNotFound } = useGitHubProjectTemplate(name);
 *
 *   if (isLoading) return <div>Loading…</div>;
 *   if (isNotFound) return <div>No such template.</div>;
 *
 *   return <h1>{template?.name}</h1>;
 * }
 * ```
 */
export function useGitHubProjectTemplate(
  name: string | undefined,
  repertoireUrl?: string,
  config?: GitHubProjectTemplateQueryConfig
): UseGitHubProjectTemplateReturn {
  const gafaelfawrUrl = useGafaelfawrUrl(repertoireUrl);
  const effectiveUrl = repertoireUrl ? gafaelfawrUrl : DEFAULT_GAFAELFAWR_URL;

  const { data, error, isPending, isLoading, refetch } = useQuery(
    githubProjectTemplateQueryOptions(name, effectiveUrl, config)
  );

  return {
    template: data,
    isLoading,
    isPending,
    error: error ?? null,
    isNotFound: error instanceof GafaelfawrError && error.statusCode === 404,
    refetch,
  };
}
