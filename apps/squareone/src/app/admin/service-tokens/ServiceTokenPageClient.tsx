'use client';

import {
  type AdminTokenFilters,
  toGafaelfawrErrorInfo,
  useAdminTokens,
} from '@lsst-sqre/gafaelfawr-client';
import { Button, ErrorMessage, Note } from '@lsst-sqre/squared';
import Link from 'next/link';
import React from 'react';

import ServiceTokensTableView from '../../../components/ServiceTokensTableView';
import { Lede } from '../../../components/Typography';
import { useRepertoireUrl } from '../../../hooks/useRepertoireUrl';
import useServiceTokenFilters from '../../../hooks/useServiceTokenFilters';
import styles from './ServiceTokenPageClient.module.css';

/**
 * The scope Gafaelfawr itself requires to list tokens across users.
 *
 * Distinct from the `adminPageScopes` mapping that decides who is *offered*
 * this page: that one is deployment-configurable, while this one is fixed by
 * the API, so a 403 from Gafaelfawr can name it outright.
 */
const TOKEN_ADMIN_API_SCOPE = 'admin:token';

/**
 * The fixed part of the listing this page shows: service tokens only, 50 at a
 * time. The sort comes from the URL ({@link useServiceTokenFilters}).
 */
const SERVICE_TOKEN_LISTING: AdminTokenFilters = {
  tokenType: 'service',
  limit: 50,
};

/**
 * Client component for the `/admin/service-tokens` admin landing page.
 *
 * Mirrors the user-token landing (`/settings/tokens`): an introduction, a
 * "Create a service token" button linking to `/admin/service-tokens/new`, and
 * the list of every bot user's service tokens from Gafaelfawr's admin token
 * listing (`GET /auth/api/v1/tokens`), resolved through Repertoire service
 * discovery. The table itself is presentational
 * ({@link ServiceTokensTableView}); what this component owns is deciding
 * *which* answer the listing produced, because Gafaelfawr's failures here are
 * not interchangeable:
 *
 * - **403** means Gafaelfawr disagrees with the `adminPageScopes` mapping that
 *   let the reader through the page gate. Not retryable, so it names the scope
 *   the API wants instead.
 * - **405 / 404** means this environment's Gafaelfawr predates the listing
 *   endpoint. That is a deployment fact, not a fault, so it renders as an
 *   informational note, again without a retry that could never succeed.
 * - Anything else — a 5xx, a 422, a network failure — may succeed on a second
 *   try, so it gets Gafaelfawr's message and a Retry button.
 *
 * The sort is held in the URL ({@link useServiceTokenFilters}) and done by
 * Gafaelfawr, so it orders every token, not just the loaded page. A header
 * click pushes the new sort into the URL; the changed filters are a new
 * listing query, which restarts pagination at the first page. Reading the URL
 * needs `useSearchParams()`, so `page.tsx` renders this under `<Suspense>`.
 *
 * The list is fetched in the browser only: `/admin` sits behind a
 * `GafaelfawrIngress`, so a server-side prefetch would not carry the session.
 * The page sits behind the `serviceTokens` page-scope gate applied by
 * `page.tsx`.
 */
export default function ServiceTokenPageClient() {
  const repertoireUrl = useRepertoireUrl();
  const { filters, setSort } = useServiceTokenFilters();
  const {
    tokens,
    isLoading,
    isLoadingMore,
    error,
    hasMore,
    totalCount,
    loadMore,
    refetch,
  } = useAdminTokens({ ...SERVICE_TOKEN_LISTING, ...filters }, repertoireUrl);

  const errorStatus = error ? toGafaelfawrErrorInfo(error).status : null;

  let listing: React.ReactNode;
  if (isLoading) {
    listing = <div className={styles.state}>Loading service tokens…</div>;
  } else if (errorStatus === 403) {
    listing = (
      <Note type="warning">
        Gafaelfawr refused this request: your account does not hold the{' '}
        <code>{TOKEN_ADMIN_API_SCOPE}</code> scope that listing service tokens
        requires. Contact your administrator to request it.
      </Note>
    );
  } else if (errorStatus === 405 || errorStatus === 404) {
    listing = (
      <Note type="info">
        This environment&rsquo;s Gafaelfawr does not support listing service
        tokens yet. The list will appear here once Gafaelfawr is upgraded.
      </Note>
    );
  } else if (error) {
    listing = (
      <div className={styles.state}>
        <ErrorMessage
          strategy="dynamic"
          message="Failed to load service tokens"
        />
        <p className={styles.errorDetail}>{error.message}</p>
        <Button
          appearance="outline"
          tone="secondary"
          size="sm"
          onClick={() => refetch()}
        >
          Retry
        </Button>
      </div>
    );
  } else {
    listing = (
      <ServiceTokensTableView
        tokens={tokens ?? []}
        totalCount={totalCount}
        hasMore={hasMore}
        isLoadingMore={isLoadingMore}
        onLoadMore={loadMore}
        sort={filters.sort}
        order={filters.order}
        onSortChange={setSort}
      />
    );
  }

  return (
    <div>
      <h1>Service tokens</h1>
      <Lede>
        Service tokens provide machine access to the Rubin Science Platform.
      </Lede>
      <p>
        Unlike user access tokens, a service token is not tied to a specific
        user account; it represents a <code>bot-</code> identity used by an
        automated client or external service.
      </p>
      <p>
        Services deployed inside the RSP&rsquo;s Kubernetes environment should
        provision their tokens with a{' '}
        <a
          href="https://gafaelfawr.lsst.io/user-guide/service-tokens.html"
          target="_blank"
          rel="noreferrer"
        >
          GafaelfawrServiceToken resource
        </a>
        {'. '}
        Use this page to manage service tokens for cluster-external services or
        applications that generally aren't Kubernetes-aware.
      </p>

      <Button as={Link} href="/admin/service-tokens/new">
        Create a service token
      </Button>

      <section className={styles.listingSection}>
        <h2>All service tokens</h2>
        <p>
          Every bot user&rsquo;s service tokens, by bot username or by creation
          date: choose with the column headers. A token managed by a{' '}
          <code>GafaelfawrServiceToken</code> Kubernetes resource is regenerated
          by Gafaelfawr after it is deleted.
        </p>
        {listing}
      </section>
    </div>
  );
}
