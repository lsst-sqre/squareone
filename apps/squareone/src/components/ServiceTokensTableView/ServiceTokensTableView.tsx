import type { TokenInfo } from '@lsst-sqre/gafaelfawr-client';
import { DataTable, type DataTableColumnDef } from '@lsst-sqre/squared';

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
};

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

// No column is sortable: the table's built-in sort would only reorder the
// loaded page, not the whole listing, so ordering is left to Gafaelfawr.
const columns: DataTableColumnDef<TokenInfo>[] = [
  {
    id: 'username',
    accessorKey: 'username',
    header: 'Bot user',
    enableSorting: false,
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
    enableSorting: false,
    cell: (info) => (
      <TokenTimestamp seconds={info.row.original.created} fallback="Unknown" />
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
 * view adds the "Load more" footer and a "Showing N of M tokens" count. It is
 * fully driven by props so Storybook can exercise it against fixtures;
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
}: ServiceTokensTableViewProps) {
  const shownCount = tokens.length;
  const noun = (totalCount ?? shownCount) === 1 ? 'token' : 'tokens';

  return (
    <div className={styles.container}>
      <DataTable
        columns={columns}
        data={tokens}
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
