import type { Metadata } from 'next';

import AdminRequired from '../../../../components/AdminRequired';
import { getStaticConfig } from '../../../../lib/config/rsc';
import GitHubProjectDetailPageClient from './GitHubProjectDetailPageClient';

const pageDescription =
  'View, edit, disable, enable, or delete a GitHub project for GitHub Actions token exchange';

type GitHubProjectDetailPageProps = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({
  params,
}: GitHubProjectDetailPageProps): Promise<Metadata> {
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
 */
export default async function GitHubProjectDetailPage({
  params,
}: GitHubProjectDetailPageProps) {
  const { id } = await params;
  return (
    <AdminRequired pageId="githubProjects">
      <GitHubProjectDetailPageClient projectId={id} />
    </AdminRequired>
  );
}
