import type { Metadata } from 'next';
import { Suspense } from 'react';

import AdminRequired from '../../../../../components/AdminRequired';
import { getStaticConfig } from '../../../../../lib/config/rsc';
import NewGitHubProjectTemplatePageClient from './NewGitHubProjectTemplatePageClient';

const pageDescription =
  'Create a GitHub project template for GitHub Actions token exchange';

export async function generateMetadata(): Promise<Metadata> {
  const config = await getStaticConfig();
  return {
    title: `New GitHub project template | ${config.siteName}`,
    description: pageDescription,
    openGraph: {
      title: 'New GitHub project template',
      description: pageDescription,
    },
  };
}

/**
 * Create-a-GitHub-project-template admin page.
 *
 * Server component that mirrors the register-a-project page: it derives the
 * page metadata from the resolved app config and renders the client component
 * that holds the creation flow. The page gates itself on the `githubProjects`
 * page scopes, like every page under `/admin/github-projects`, so a direct
 * visit without them is refused in-page rather than offering a form whose
 * submit would 403.
 *
 * The client component reads query parameters via `useSearchParams()` to
 * seed the form, so it must sit under a `<Suspense>` boundary to satisfy the
 * App Router's static-rendering requirement.
 */
export default function NewGitHubProjectTemplatePage() {
  return (
    <AdminRequired pageId="githubProjects">
      <Suspense>
        <NewGitHubProjectTemplatePageClient />
      </Suspense>
    </AdminRequired>
  );
}
