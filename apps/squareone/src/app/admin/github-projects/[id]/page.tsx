import type { Metadata } from 'next';

import AdminRequired from '../../../../components/AdminRequired';
import { getStaticConfig } from '../../../../lib/config/rsc';
import {
  ALREADY_PROVISIONED_PARAM,
  isAlreadyProvisionedParam,
} from '../../../../lib/githubProjects/paths';
import GitHubProjectDetailPageClient from './GitHubProjectDetailPageClient';

const pageDescription =
  'View, edit, disable, enable, or delete a GitHub project for GitHub Actions token exchange';

type GitHubProjectDetailPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({
  params,
}: Pick<GitHubProjectDetailPageProps, 'params'>): Promise<Metadata> {
  const { id } = await params;
  const config = await getStaticConfig();
  return {
    title: `GitHub project ${id} | ${config.siteName}`,
    description: pageDescription,
    openGraph: {
      title: `GitHub project ${id}`,
      description: pageDescription,
    },
  };
}

/**
 * GitHub project detail page.
 *
 * Server component that mirrors the other GitHub project routes: it derives
 * the page metadata from the resolved app config and the route id, then
 * renders the client container holding the metadata, edit, status and delete
 * flows. The page gates itself on the `githubProjects` page scopes, so a
 * direct visit without them is refused here rather than offering a form and
 * buttons whose requests would 403.
 *
 * The title carries the route id rather than the repository: the project is
 * fetched in the browser (`/admin` sits behind a Gafaelfawr ingress, so the
 * server has nothing to fetch it with).
 *
 * The registration page marks the URL with `?provisioned=existing`
 * ({@link ALREADY_PROVISIONED_PARAM}) when provisioning found the repository
 * already provisioned from the same template, and the client says so. It is
 * read here, from the page's search parameters, so the client needs neither
 * `useSearchParams()` nor a `<Suspense>` boundary for it.
 */
export default async function GitHubProjectDetailPage({
  params,
  searchParams,
}: GitHubProjectDetailPageProps) {
  const { id } = await params;
  const query = await searchParams;
  return (
    <AdminRequired pageId="githubProjects">
      <GitHubProjectDetailPageClient
        projectId={id}
        alreadyProvisioned={isAlreadyProvisionedParam(
          query[ALREADY_PROVISIONED_PARAM]
        )}
      />
    </AdminRequired>
  );
}
