import type { Metadata } from 'next';
import { Suspense } from 'react';

import AdminRequired from '../../../../components/AdminRequired';
import { getStaticConfig } from '../../../../lib/config/rsc';
import NewGitHubProjectPageClient from './NewGitHubProjectPageClient';

const pageDescription =
  'Register a GitHub project for GitHub Actions token exchange';

export async function generateMetadata(): Promise<Metadata> {
  const config = await getStaticConfig();
  return {
    title: `Register a GitHub project | ${config.siteName}`,
    description: pageDescription,
    openGraph: {
      title: 'Register a GitHub project',
      description: pageDescription,
    },
  };
}

/**
 * Register-a-GitHub-project admin page.
 *
 * Server component that mirrors the other admin pages: it derives the page
 * metadata from the resolved app config and renders the client component
 * that holds the registration flow. The page gates itself on the
 * `githubProjects` page scopes, so a direct visit without them is refused
 * in-page rather than offering a form whose submit would 403.
 *
 * The client component reads query parameters via `useSearchParams()` to
 * seed the form, so it must sit under a `<Suspense>` boundary to satisfy the
 * App Router's static-rendering requirement.
 */
export default function NewGitHubProjectPage() {
  return (
    <AdminRequired pageId="githubProjects">
      <Suspense>
        <NewGitHubProjectPageClient />
      </Suspense>
    </AdminRequired>
  );
}
