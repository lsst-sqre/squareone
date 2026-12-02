'use client';

import {
  type AdminTokenFilters,
  type SortOrder,
  type TokenInfo,
  type TokenSort,
  toGafaelfawrErrorInfo,
  useAdminTokens,
  useDeleteToken,
} from '@lsst-sqre/gafaelfawr-client';
import { Button, ErrorMessage, Note } from '@lsst-sqre/squared';
import Link from 'next/link';

import ServiceTokenFilters from '../../../components/ServiceTokenFilters';
import ServiceTokensTableView from '../../../components/ServiceTokensTableView';
import { Lede } from '../../../components/Typography';
import { useLoginInfo } from '../../../hooks/useLoginInfo';
import { useRepertoireUrl } from '../../../hooks/useRepertoireUrl';
import useServiceTokenFilters, {
  type ServiceTokenFilters as ServiceTokenFilterState,
} from '../../../hooks/useServiceTokenFilters';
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
 * time. The filters and sort come from the URL ({@link useServiceTokenFilters}).
 */
const SERVICE_TOKEN_LISTING: AdminTokenFilters = {
  tokenType: 'service',
  limit: 50,
};

/** The page that creates a service token. */
const NEW_SERVICE_TOKEN_URL = '/admin/service-tokens/new';

/**
 * The "Create a service token" link: pre-filled with the bot user when the
 * list is filtered to exactly one valid bot username (the `/new` page reads
 * `?username=`), and empty for a prefix, an invalid entry, or no filter, which
 * do not name one bot user.
 */
function newServiceTokenHref(
  filters: ServiceTokenFilterState,
  botUserError: string | null
): string {
  if (filters.username === undefined || botUserError !== null) {
    return NEW_SERVICE_TOKEN_URL;
  }
  const params = new URLSearchParams({ username: filters.username });
  return `${NEW_SERVICE_TOKEN_URL}?${params.toString()}`;
}

type ListingFailureProps = {
  /** Why the listing failed. */
  error: Error;
  /** Fetch the listing again. */
  onRetry: () => void;
};

/**
 * What takes the table's place when the listing failed with no rows to show:
 * the first load's failure, or a new listing's (its placeholder rows go once
 * it fails). The failures here are not interchangeable:
 *
 * - **403** means Gafaelfawr disagrees with the `adminPageScopes` mapping that
 *   let the reader through the page gate. Not retryable, so it names the scope
 *   the API wants instead.
 * - **405 / 404** means this environment's Gafaelfawr predates the listing
 *   endpoint. That is a deployment fact, not a fault, so it renders as an
 *   informational note, again without a retry that could never succeed.
 * - Anything else — a 5xx, a 422, a network failure — may succeed on a second
 *   try, so it gets Gafaelfawr's message and a Retry button.
 */
function ListingFailure({ error, onRetry }: ListingFailureProps) {
  const { status } = toGafaelfawrErrorInfo(error);
  if (status === 403) {
    return (
      <Note type="warning">
        Gafaelfawr refused this request: your account does not hold the{' '}
        <code>{TOKEN_ADMIN_API_SCOPE}</code> scope that listing service tokens
        requires. Contact your administrator to request it.
      </Note>
    );
  }
  if (status === 405 || status === 404) {
    return (
      <Note type="info">
        This environment&rsquo;s Gafaelfawr does not support listing service
        tokens yet. The list will appear here once Gafaelfawr is upgraded.
      </Note>
    );
  }
  return (
    <div className={styles.state}>
      <ErrorMessage
        strategy="dynamic"
        message="Failed to load service tokens"
      />
      <p className={styles.errorDetail}>{error.message}</p>
      <Button appearance="outline" tone="secondary" size="sm" onClick={onRetry}>
        Retry
      </Button>
    </div>
  );
}

type LoadedListingFailureProps = ListingFailureProps & {
  /** Whether the next page failed ("Load more"), not a background refetch. */
  isLoadMoreError: boolean;
};

/**
 * A failed fetch over a listing already on screen, shown beneath its table:
 * a failed "Load more", or a failed background refetch of the loaded pages
 * (after a delete, or when the browser tab regains focus). The rows stay, so
 * whatever the status, this is Gafaelfawr's message and a Retry button, which
 * repeats what failed (`onRetry`).
 */
function LoadedListingFailure({
  error,
  isLoadMoreError,
  onRetry,
}: LoadedListingFailureProps) {
  return (
    <div className={styles.loadedFailure}>
      <ErrorMessage
        strategy="dynamic"
        message={
          isLoadMoreError
            ? 'Failed to load more service tokens'
            : 'Failed to refresh service tokens'
        }
      />
      <p className={styles.errorDetail}>{error.message}</p>
      <Button appearance="outline" tone="secondary" size="sm" onClick={onRetry}>
        Retry
      </Button>
    </div>
  );
}

type ServiceTokenListingProps = {
  /** The listing's filters and sort, already validated. */
  filters: ServiceTokenFilterState;
  /** Whether `filters` narrow the list, which changes the empty message. */
  isFiltered: boolean;
  /** Push a new server-side sort, from a header click. */
  onSortChange: (sort: TokenSort, order: SortOrder) => void;
};

/**
 * The service-token list for one set of filters: fetches it from Gafaelfawr
 * and picks the state to render.
 *
 * Only the first load, with no listing yet, shows a loading message, including
 * while its request waits offline. A new sort or filters is a new listing
 * query, but while it loads the previous listing's rows stay in the table as
 * placeholders (marked busy, with "Load more" pending and Delete disabled), so
 * the table stays mounted and a header that was just activated keeps keyboard
 * focus.
 *
 * A failure takes the table's place ({@link ListingFailure}) only when there
 * are no rows to show: the first load's, or a new listing's. A failed "Load
 * more" or background refetch leaves TanStack Query's loaded pages in place,
 * so the table stays and the failure is shown beneath it
 * ({@link LoadedListingFailure}), with a Retry that asks for the next page
 * again or refetches the loaded pages, whichever failed. It clears once a
 * later fetch of the listing succeeds.
 *
 * Each row's Delete action revokes the token through Gafaelfawr's per-user
 * token API, as the token's bot user (`DELETE /users/{username}/tokens/{key}`,
 * which a token admin may call for any user). As soon as Gafaelfawr confirms
 * the delete, `useDeleteToken` removes the token from every cached admin
 * token listing, so its row goes and the count drops by one while the
 * confirmation dialog is still open ("49 of 52" in a paged listing, until the
 * refetch refills the page). It then refetches the listings, and settles once
 * this one has refetched, or after at most `DELETE_TOKEN_REFETCH_WAIT_MS`
 * (3 seconds) if the refetch is slow or retrying; the dialog closes then, and
 * focus moves to the row now in the deleted row's place. If the refetch fails,
 * the row stays gone and the failure shows beneath the table, with a Retry
 * that lists the tokens again; a failed delete is shown inline by the table
 * and changes no rows. While the loaded pages are refetched in the
 * background (after a delete, or a token created elsewhere), "Load more" and
 * each row's Delete wait for the refetch, so neither acts on stale rows: a
 * next-page fetch then would cancel the refetch and keep a deleted token
 * listed.
 *
 * Mounting this is what issues the request, so the page renders it only once
 * the filters are valid.
 */
function ServiceTokenListing({
  filters,
  isFiltered,
  onSortChange,
}: ServiceTokenListingProps) {
  const repertoireUrl = useRepertoireUrl();
  const {
    tokens,
    isPending,
    isLoadingMore,
    isPlaceholderData,
    isRefetching,
    error,
    isLoadMoreError,
    hasMore,
    totalCount,
    loadMore,
    refetch,
  } = useAdminTokens({ ...SERVICE_TOKEN_LISTING, ...filters }, repertoireUrl);
  const { deleteToken } = useDeleteToken(repertoireUrl);

  const handleDeleteToken = (token: TokenInfo) =>
    deleteToken(token.username, token.token);

  // `isPending`, not `isLoading`: a first load paused for want of a network
  // connection is not loading, but has no listing to show either.
  if (isPending) {
    return <div className={styles.state}>Loading service tokens…</div>;
  }
  if (error && tokens === undefined) {
    return <ListingFailure error={error} onRetry={() => refetch()} />;
  }
  return (
    <>
      <ServiceTokensTableView
        tokens={tokens ?? []}
        totalCount={totalCount}
        hasMore={hasMore}
        isLoadingMore={isLoadingMore}
        onLoadMore={loadMore}
        isPlaceholderData={isPlaceholderData}
        isRefetching={isRefetching}
        emptyContent={
          isFiltered
            ? 'No service tokens match your filters.'
            : 'No service tokens exist.'
        }
        sort={filters.sort}
        order={filters.order}
        // A new filter clears a delete failure shown for the previous listing.
        listingKey={JSON.stringify(filters)}
        onSortChange={onSortChange}
        onDeleteToken={handleDeleteToken}
      />
      {error && (
        <LoadedListingFailure
          error={error}
          isLoadMoreError={isLoadMoreError}
          onRetry={isLoadMoreError ? loadMore : () => refetch()}
        />
      )}
    </>
  );
}

/**
 * Client component for the `/admin/service-tokens` admin landing page.
 *
 * Mirrors the user-token landing (`/settings/tokens`): an introduction, a
 * "Create a service token" button linking to `/admin/service-tokens/new` (with
 * the bot user pre-filled while the list is filtered to exactly one), and
 * the list of every bot user's service tokens from Gafaelfawr's admin token
 * listing (`GET /auth/api/v1/tokens`), resolved through Repertoire service
 * discovery. The filter bar ({@link ServiceTokenFilters}) and table
 * ({@link ServiceTokensTableView}) are presentational; the list's states, and
 * deleting a token from it, live in {@link ServiceTokenListing}.
 *
 * The filters and sort are held in the URL ({@link useServiceTokenFilters})
 * and applied by Gafaelfawr, so they cover every token, not just the loaded
 * page. A submitted filter or a header click pushes into the URL, without
 * scrolling the page, and builds on any earlier change still on its way there,
 * so quick changes in a row all land; the changed filters are a new listing
 * query, which restarts pagination at the first page. A bot-user filter that
 * fails validation (from a hand-edited URL) is
 * shown as an inline error in the filter bar and the list is not requested at
 * all. Reading the URL needs `useSearchParams()`, so `page.tsx` renders this
 * under `<Suspense>`.
 *
 * The "Scopes" picker offers the scopes configured in Gafaelfawr, from its
 * login info (the full configured list, not just the admin's own scopes, since
 * a service token can hold any of them). Until login info arrives the picker
 * has no scopes to choose from; a scope already in the URL still filters the
 * list and shows as a badge.
 *
 * The list is fetched in the browser only: `/admin` sits behind a
 * `GafaelfawrIngress`, so a server-side prefetch would not carry the session.
 * The page sits behind the `serviceTokens` page-scope gate applied by
 * `page.tsx`.
 */
export default function ServiceTokenPageClient() {
  const {
    filters,
    isFiltered,
    botUserError,
    setSort,
    setBotUserFilter,
    setScopes,
    clearFilters,
  } = useServiceTokenFilters();
  const { loginInfo } = useLoginInfo();
  // This app sets `strictNullChecks: false`, so Zod types a configured scope's
  // name as optional; skip any without one.
  const availableScopes =
    loginInfo?.config.scopes.flatMap((scope) =>
      scope.name ? [scope.name] : []
    ) ?? [];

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

      <Button as={Link} href={newServiceTokenHref(filters, botUserError)}>
        Create a service token
      </Button>

      <section className={styles.listingSection}>
        <h2>All service tokens</h2>
        <p>
          Every bot user&rsquo;s service tokens. Narrow the list by bot user and
          by scope, and sort it by bot username or creation date with the column
          headers. A token managed by a <code>GafaelfawrServiceToken</code>{' '}
          Kubernetes resource is regenerated by Gafaelfawr after it is deleted.
        </p>
        <ServiceTokenFilters
          filters={filters}
          availableScopes={availableScopes}
          onBotUserChange={setBotUserFilter}
          onScopesChange={setScopes}
          onClearFilters={clearFilters}
        />
        {botUserError === null && (
          <ServiceTokenListing
            filters={filters}
            isFiltered={isFiltered}
            onSortChange={setSort}
          />
        )}
      </section>
    </div>
  );
}
