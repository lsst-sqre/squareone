import type { Metadata } from 'next';
import { Suspense } from 'react';

import AdminRequired from '../../../../../../components/AdminRequired';
import { getStaticConfig } from '../../../../../../lib/config/rsc';
import GitHubProjectTemplateProjectsPageClient from './GitHubProjectTemplateProjectsPageClient';

const pageDescription =
  'List, filter, disable, enable, or delete the GitHub projects provisioned from a GitHub project template';

type GitHubProjectTemplateProjectsPageProps = {
  params: Promise<{ name: string }>;
};

export async function generateMetadata({
  params,
}: GitHubProjectTemplateProjectsPageProps): Promise<Metadata> {
  const { name } = await params;
  const config = await getStaticConfig();
  const title = `GitHub projects provisioned from ${name}`;
  return {
    title: `${title} | ${config.siteName}`,
    description: pageDescription,
    openGraph: {
      title,
      description: pageDescription,
    },
  };
}

/**
 * Projects provisioned from one GitHub project template.
 *
 * Server component that mirrors the GitHub projects listing page: it derives
 * the page metadata from the resolved app config and the route's template
 * name, then renders the client container holding the listing. The page
 * gates itself on the `githubProjects` page scopes, like every page under
 * `/admin/github-projects`.
 *
 * Next hands the `[name]` segment over decoded. The client component reads
 * the repository filter from the URL query string via `useSearchParams()`
 * (through `useRepositoryFilterParam`), so it must sit under a `<Suspense>`
 * boundary to satisfy the App Router's static-rendering requirement.
 */
export default async function GitHubProjectTemplateProjectsPage({
  params,
}: GitHubProjectTemplateProjectsPageProps) {
  const { name } = await params;
  return (
    <AdminRequired pageId="githubProjects">
      <Suspense>
        <GitHubProjectTemplateProjectsPageClient templateName={name} />
      </Suspense>
    </AdminRequired>
  );
}
