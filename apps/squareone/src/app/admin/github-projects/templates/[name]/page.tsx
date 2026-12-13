import type { Metadata } from 'next';

import AdminRequired from '../../../../../components/AdminRequired';
import { getStaticConfig } from '../../../../../lib/config/rsc';
import GitHubProjectTemplateDetailPageClient from './GitHubProjectTemplateDetailPageClient';

const pageDescription =
  'View, edit, disable, enable, or delete a GitHub project template for GitHub Actions token exchange';

type GitHubProjectTemplateDetailPageProps = {
  params: Promise<{ name: string }>;
};

export async function generateMetadata({
  params,
}: GitHubProjectTemplateDetailPageProps): Promise<Metadata> {
  const { name } = await params;
  const config = await getStaticConfig();
  return {
    title: `GitHub project template ${name} | ${config.siteName}`,
    description: pageDescription,
    openGraph: {
      title: `GitHub project template ${name}`,
      description: pageDescription,
    },
  };
}

/**
 * GitHub project template detail page.
 *
 * Server component that mirrors the project detail page: it derives the page
 * metadata from the resolved app config and the route's template name, then
 * renders the client container holding the metadata, edit, status and delete
 * flows. The page gates itself on the `githubProjects` page scopes, so a
 * direct visit without them is refused here rather than offering a form and
 * buttons whose requests would 403.
 *
 * Next hands the `[name]` segment over decoded. The template itself is
 * fetched in the browser (`/admin` sits behind a Gafaelfawr ingress, so the
 * server has nothing to fetch it with).
 */
export default async function GitHubProjectTemplateDetailPage({
  params,
}: GitHubProjectTemplateDetailPageProps) {
  const { name } = await params;
  return (
    <AdminRequired pageId="githubProjects">
      <GitHubProjectTemplateDetailPageClient templateName={name} />
    </AdminRequired>
  );
}
