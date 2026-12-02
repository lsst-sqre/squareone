import type { Metadata } from 'next';
import { Suspense } from 'react';

import AdminRequired from '../../../components/AdminRequired';
import { getStaticConfig } from '../../../lib/config/rsc';
import ServiceTokenPageClient from './ServiceTokenPageClient';

const pageDescription =
  'Create and manage Gafaelfawr service tokens for bot users';

export async function generateMetadata(): Promise<Metadata> {
  const config = await getStaticConfig();
  return {
    title: `Service tokens | ${config.siteName}`,
    description: pageDescription,
    openGraph: {
      title: 'Service tokens',
      description: pageDescription,
    },
  };
}

/**
 * Service-token admin page.
 *
 * Server component that mirrors the Sentry admin page: it derives the page
 * metadata from the resolved app config and renders the client component that
 * holds the page UI. The page gates itself on the `serviceTokens` page scopes
 * so a direct visit by someone whose scopes reach a different admin page is
 * refused here rather than 403-ing request by request.
 *
 * The client component reads the listing's sort from the URL query string via
 * `useSearchParams()` (through `useServiceTokenFilters`), so it must sit under
 * a `<Suspense>` boundary to satisfy the App Router's static-rendering
 * requirement.
 */
export default function ServiceTokenPage() {
  return (
    <AdminRequired pageId="serviceTokens">
      <Suspense>
        <ServiceTokenPageClient />
      </Suspense>
    </AdminRequired>
  );
}
