import type { Metadata } from 'next';

import AdminRequired from '../../../../components/AdminRequired';
import { getStaticConfig } from '../../../../lib/config/rsc';
import GitHubProjectTemplatesPageClient from './GitHubProjectTemplatesPageClient';

const pageDescription =
  "Manage the templates that GitHub projects for this environment's GitHub Actions token exchange are provisioned from";

export async function generateMetadata(): Promise<Metadata> {
  const config = await getStaticConfig();
  return {
    title: `GitHub project templates | ${config.siteName}`,
    description: pageDescription,
    openGraph: {
      title: 'GitHub project templates',
      description: pageDescription,
    },
  };
}

/**
 * GitHub project templates admin page.
 *
 * Server component that mirrors the GitHub projects listing page: it derives
 * the page metadata from the resolved app config and renders the client
 * component that holds the page UI. Templates live in the same Gafaelfawr
 * registry, behind the same `admin:token` routes, as projects, so the page
 * gates itself on the `githubProjects` page scopes like every page under
 * `/admin/github-projects`.
 */
export default function GitHubProjectTemplatesPage() {
  return (
    <AdminRequired pageId="githubProjects">
      <GitHubProjectTemplatesPageClient />
    </AdminRequired>
  );
}
