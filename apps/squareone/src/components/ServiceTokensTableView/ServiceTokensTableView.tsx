import type {
  SortOrder,
  TokenInfo,
  TokenSort,
} from '@lsst-sqre/gafaelfawr-client';
import {
  DataTable,
  type DataTableColumnDef,
  type DataTableSortingState,
} from '@lsst-sqre/squared';
import React from 'react';

import {
  formatAsISODate,
  formatUtcTimestamp,
  parseTimestamp,
} from '../../lib/utils/dateFormatters';
import { TokenScopeBadge } from '../TokenHistory/TokenScopeBadge';
import styles from './ServiceTokensTableView.module.css';

export type ServiceTokensTableViewProps = {
  /** The currently-loaded service tokens, in the order Gafaelfawr sorted them. */
  tokens: TokenInfo[];
  /** Total number of matching tokens (from `X-Total-Count`), when known. */
  totalCount?: number | null;
  /** Whether Gafaelfawr has more pages of tokens to load. */
  hasMore?: boolean;
  /** Whether the next page is currently loading. */
  isLoadingMore?: boolean;
  /** Fetch the next page of tokens and append it to `tokens`. */
  onLoadMore?: () => void;
  /** What the table body says when there are no tokens to show. */
  emptyContent?: React.ReactNode;
  /** The field Gafaelfawr sorted `tokens` by (default `username`). */
  sort?: TokenSort;
  /** The direction Gafaelfawr sorted `tokens` in (default `asc`). */
  order?: SortOrder;
  /**
   * Ask for a new server-side sort, from a click on the "Bot user" or
   * "Created" header. Supplying it makes those two headers sortable; without
   * it no header is.
   */
  onSortChange?: (sort: TokenSort, order: SortOrder) => void;
};

/** A server-side sort of the listing. */
type ServiceTokenSort = { sort: TokenSort; order: SortOrder };

/** What `DataTable` reports a header click with: a state or its updater. */
type SortingUpdater =
  | DataTableSortingState
  | ((old: DataTableSortingState) => DataTableSortingState);

/**
 * The ids of the sortable columns, which are Gafaelfawr's sort fields, so a
 * column id is passed straight through as the `sort` parameter.
 */
const SORTABLE_COLUMNS: readonly TokenSort[] = ['username', 'created'];

function isSortableColumn(id: string): id is TokenSort {
  return (SORTABLE_COLUMNS as readonly string[]).includes(id);
}

/**
 * The server-side sort a header click asks for.
 *
 * `proposed` is the sort state the table would move to. Only *which* header
 * was clicked is taken from it: the table's own cycle starts the non-text
 * Created column descending and ends in "unsorted", while this listing is
 * always sorted. A clicked column other than the current one (shift-click
 * included, which proposes a multi-column sort) sorts by that column
 * ascending; anything else (the current column toggled or dropped) flips the
 * current order.
 */
function nextSort(
  current: ServiceTokenSort,
  proposed: DataTableSortingState
): ServiceTokenSort {
  const clicked = proposed.find((entry) => entry.id !== current.sort);
  if (clicked && isSortableColumn(clicked.id)) {
    return { sort: clicked.id, order: 'asc' };
  }
  return {
    sort: current.sort,
    order: current.order === 'asc' ? 'desc' : 'asc',
  };
}

/**
 * A token timestamp (epoch seconds) as a `<time>` showing its UTC date, with
 * the full `YYYY-MM-DD HH:MM UTC` time on hover, or `fallback` when the token
 * has none. The date alone keeps the two date columns narrow enough for the
 * scopes to sit side by side in the admin content column.
 */
function TokenTimestamp({
  seconds,
  fallback,
}: {
  seconds: number | null | undefined;
  fallback: string;
}) {
  const date = parseTimestamp(seconds);
  if (!date) {
    return <span className={styles.muted}>{fallback}</span>;
  }
  const iso = date.toISOString();
  return (
    <time
      dateTime={iso}
      title={formatUtcTimestamp(iso)}
      className={styles.timestamp}
    >
      {formatAsISODate(date)}
    </time>
  );
}

/**
 * The table's columns. Only "Bot user" and "Created" (the
 * {@link SORTABLE_COLUMNS}) can be sorted, and only when `sortable` — the
 * caller re-sorts on the server. Otherwise no column is, because the table's
 * own sort would reorder only the loaded page.
 */
function makeColumns(sortable: boolean): DataTableColumnDef<TokenInfo>[] {
  return [
    {
      id: 'username',
      accessorKey: 'username',
      header: 'Bot user',
      enableSorting: sortable,
      cell: (info) => (
        <div className={styles.botUser}>
          <span className={styles.username}>{info.row.original.username}</span>
          <code className={styles.tokenKey}>{info.row.original.token}</code>
        </div>
      ),
    },
    {
      id: 'scopes',
      accessorKey: 'scopes',
      header: 'Scopes',
      enableSorting: false,
      cell: (info) => {
        const scopes = [...info.row.original.scopes].sort();
        if (scopes.length === 0) {
          return <span className={styles.muted}>No scopes</span>;
        }
        return (
          <ul
            className={styles.scopeList}
            aria-label={`Scopes of ${info.row.original.token}`}
          >
            {scopes.map((scope) => (
              <li key={scope}>
                <TokenScopeBadge scope={scope} />
              </li>
            ))}
          </ul>
        );
      },
    },
    {
      id: 'created',
      accessorKey: 'created',
      header: 'Created',
      enableSorting: sortable,
      cell: (info) => (
        <TokenTimestamp
          seconds={info.row.original.created}
          fallback="Unknown"
        />
      ),
    },
    {
      id: 'expires',
      accessorKey: 'expires',
      header: 'Expires',
      enableSorting: false,
      cell: (info) => (
        <TokenTimestamp seconds={info.row.original.expires} fallback="Never" />
      ),
    },
  ];
}

/**
 * Presentational listing of Gafaelfawr service tokens across every bot user.
 *
 * Each row is one token: the bot user it belongs to with the token key in
 * monospace beneath, its scopes as sorted badges (coloured like the user-token
 * listing's), and when it was created and expires ("Never" when it does not).
 * There is no per-token details link: `/settings/tokens/<key>` does not
 * resolve for another user's token.
 *
 * Rows render in the order given — Gafaelfawr's server-side order — and the
 * view adds the "Load more" footer and a "Showing N of M tokens" count.
 *
 * With `onSortChange`, the "Bot user" and "Created" headers sort the whole
 * listing on the server: the headers show `sort` / `order`, clicking an
 * inactive header asks for that column ascending, and clicking the active one
 * asks for the other direction. There is no unsorted state. The view never
 * reorders `tokens` itself; the caller re-queries and passes the new rows and
 * sort back.
 *
 * It is fully driven by props so Storybook can exercise it against fixtures;
 * fetching, and the loading and failure states, live in the container
 * (`ServiceTokenPageClient`).
 */
export default function ServiceTokensTableView({
  tokens,
  totalCount = null,
  hasMore = false,
  isLoadingMore = false,
  onLoadMore,
  emptyContent = 'No service tokens exist.',
  sort = 'username',
  order = 'asc',
  onSortChange,
}: ServiceTokensTableViewProps) {
  const shownCount = tokens.length;
  const noun = (totalCount ?? shownCount) === 1 ? 'token' : 'tokens';

  const sortable = onSortChange !== undefined;
  const columns = React.useMemo(() => makeColumns(sortable), [sortable]);
  const sorting: DataTableSortingState = [{ id: sort, desc: order === 'desc' }];

  const handleSortingChange = (updater: SortingUpdater) => {
    const proposed = typeof updater === 'function' ? updater(sorting) : updater;
    const next = nextSort({ sort, order }, proposed);
    onSortChange?.(next.sort, next.order);
  };

  return (
    <div className={styles.container}>
      <DataTable
        columns={columns}
        data={tokens}
        {...(sortable ? { sorting, onSortingChange: handleSortingChange } : {})}
        getRowId={(token) => token.token}
        hasMore={hasMore}
        isLoadingMore={isLoadingMore}
        onLoadMore={onLoadMore}
        aria-label="Service tokens"
        emptyContent={emptyContent}
      />
      {shownCount > 0 && (
        <p className={styles.count}>
          Showing {shownCount}
          {totalCount !== null ? ` of ${totalCount}` : ''} {noun}
        </p>
      )}
    </div>
  );
}
