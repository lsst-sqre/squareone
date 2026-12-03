import type { Metadata } from 'next';
import { Suspense } from 'react';

import AdminRequired from '../../../components/AdminRequired';
import { getStaticConfig } from '../../../lib/config/rsc';
import GitHubProjectsPageClient from './GitHubProjectsPageClient';

const pageDescription =
  "Manage the GitHub projects registered for this environment's GitHub Actions token exchange";

export async function generateMetadata(): Promise<Metadata> {
  const config = await getStaticConfig();
  return {
    title: `GitHub projects | ${config.siteName}`,
    description: pageDescription,
    openGraph: {
      title: 'GitHub projects',
      description: pageDescription,
    },
  };
}

/**
 * GitHub projects admin page.
 *
 * Server component that mirrors the OIDC clients admin page: it derives the
 * page metadata from the resolved app config and renders the client component
 * that holds the page UI. The page gates itself on the `githubProjects` page
 * scopes so a direct visit by someone whose scopes reach a different admin
 * page is refused here rather than 403-ing request by request.
 *
 * The client component reads the repository filter from the URL query string
 * via `useSearchParams()` (through `useRepositoryFilterParam`), so it must sit
 * under a `<Suspense>` boundary to satisfy the App Router's static-rendering
 * requirement.
 */
export default function GitHubProjectsPage() {
  return (
    <AdminRequired pageId="githubProjects">
      <Suspense>
        <GitHubProjectsPageClient />
      </Suspense>
    </AdminRequired>
  );
}
