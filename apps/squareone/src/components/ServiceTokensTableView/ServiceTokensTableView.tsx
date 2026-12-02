import type {
  SortOrder,
  TokenInfo,
  TokenSort,
} from '@lsst-sqre/gafaelfawr-client';
import {
  Button,
  DataTable,
  type DataTableColumnDef,
  type DataTableSortingState,
  ErrorMessage,
} from '@lsst-sqre/squared';
import { X } from 'lucide-react';
import React from 'react';

import {
  formatAsISODate,
  formatUtcTimestamp,
  parseTimestamp,
} from '../../lib/utils/dateFormatters';
import DeleteTokenModal from '../AccessTokensView/DeleteTokenModal';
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
  /**
   * Whether `tokens` are the previous listing's, kept on screen while the
   * caller loads a listing with a new sort or filters. The table stays
   * mounted, so a header keeps focus, but is marked busy (`aria-busy`) with
   * its rows dimmed, "Load more" is pending (ignoring presses, but keeping
   * focus), and each row's Delete is disabled until the caller passes the new
   * listing's rows. When the previous listing was
   * empty, the table body says the listing is loading rather than showing
   * `emptyContent`, which would describe the new listing before it arrives.
   */
  isPlaceholderData?: boolean;
  /**
   * Whether the caller is refetching `tokens` in the background, as after a
   * delete, so the rows may be stale until it lands. The rows stay as they are
   * (not dimmed or marked busy), but each row's Delete is unavailable
   * (`aria-disabled`, opening no confirmation) and "Load more" ignores
   * clicks, so nobody deletes a token that is already gone or appends a page
   * to stale rows. Neither button is `disabled`, which would drop keyboard
   * focus from it.
   */
  isRefetching?: boolean;
  /**
   * What the table body says when there are no tokens to show, except over
   * placeholder data (`isPlaceholderData`), when the listing is still loading.
   */
  emptyContent?: React.ReactNode;
  /** The field Gafaelfawr sorted `tokens` by (default `username`). */
  sort?: TokenSort;
  /** The direction Gafaelfawr sorted `tokens` in (default `asc`). */
  order?: SortOrder;
  /**
   * Identifies the listing `tokens` belong to beyond `sort` and `order`: its
   * filters, serialized, say. When it changes, as when `sort` or `order` do,
   * a delete failure shown for the previous listing is cleared.
   */
  listingKey?: string;
  /**
   * Ask for a new server-side sort, from a click on the "Bot user" or
   * "Created" header. Supplying it makes those two headers sortable; without
   * it no header is.
   */
  onSortChange?: (sort: TokenSort, order: SortOrder) => void;
  /**
   * Revoke a token, once the admin has confirmed its row's Delete action.
   * Supplying it adds the Delete action column; without it no row offers one.
   *
   * Resolve once Gafaelfawr has deleted the token, by which time the caller
   * should be passing `tokens` and `totalCount` without it: then keyboard
   * focus moves to the row that took its place as the confirmation closes. The
   * caller may drop it while the confirmation is still open, as the page does
   * from its cached listing the moment the delete succeeds, ahead of the
   * listing's refresh, and may pass `isRefetching` meanwhile. A token still
   * listed when the delete resolves keeps focus on its own Delete button. Or
   * reject with an `Error`, whose message the view shows above the table,
   * leaving the row in place.
   */
  onDeleteToken?: (token: TokenInfo) => Promise<void>;
};

/** A server-side sort of the listing. */
type ServiceTokenSort = { sort: TokenSort; order: SortOrder };

/**
 * A token whose Delete was chosen, and its row's place in `tokens` then, so
 * focus can move to the row that takes that place once the token is gone.
 */
type DeleteTarget = { token: TokenInfo; index: number };

/**
 * What the table body says over an empty placeholder listing: the new listing
 * is on its way, and may well have rows.
 */
const LOADING_CONTENT = 'Loading service tokens…';

/**
 * A delete that failed: which token, why, and in which listing (see
 * {@link listingIdentity}).
 */
type DeleteFailure = DeleteTarget & { message: string; listing: string };

/**
 * Identifies a listing by its sort and `listingKey`, so a delete failure can
 * be dropped once the listing it was shown for is replaced.
 */
function listingIdentity(
  sort: TokenSort,
  order: SortOrder,
  listingKey: string | undefined
): string {
  return JSON.stringify([sort, order, listingKey ?? null]);
}

/** Whether `token` is among `tokens`, compared by key. */
function isListed(tokens: TokenInfo[], token: TokenInfo): boolean {
  return tokens.some((listed) => listed.token === token.token);
}

/**
 * Which of the rows, given by their token keys in order, should have its
 * Delete focused once `target`'s confirmation closes: the target's own row
 * while it is listed; else the row now in its place, or the last row when it
 * was last; or `null` when no rows are left.
 */
function focusRowIndex(
  keys: readonly (string | undefined)[],
  { token, index }: DeleteTarget
): number | null {
  const own = keys.indexOf(token.token);
  if (own !== -1) return own;
  if (keys.length === 0) return null;
  return Math.max(0, Math.min(index, keys.length - 1));
}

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
 * Whether each row's Delete can be used: `available`; `disabled` while the
 * rows are placeholders for a new listing; or `unavailable` while they are
 * refetched in the background, when the button stays enabled, so it keeps
 * keyboard focus, but is marked `aria-disabled` and asks for nothing.
 */
type DeleteAvailability = 'available' | 'disabled' | 'unavailable';

/**
 * Hands {@link DeleteAvailability} to the Delete buttons. A context rather
 * than a column argument keeps the column definitions, and so each cell's
 * component, stable when it changes: a new cell renderer would remount every
 * button, dropping keyboard focus from the one in use.
 */
const DeleteAvailabilityContext =
  React.createContext<DeleteAvailability>('available');

/**
 * A row's Delete button, asking for confirmation through `onRequestDelete`
 * as {@link DeleteAvailabilityContext} allows. Its accessible name carries the
 * token key and bot user, since every row's visible label is the same, and
 * its `data-token-key` the token key alone, so focus can be moved to it.
 */
function DeleteTokenButton({
  token,
  index,
  onRequestDelete,
}: DeleteTarget & { onRequestDelete: (target: DeleteTarget) => void }) {
  const availability = React.useContext(DeleteAvailabilityContext);
  const unavailable = availability === 'unavailable';
  return (
    <Button
      data-token-key={token.token}
      type="button"
      tone="danger"
      appearance="outline"
      size="sm"
      aria-label={`Delete token ${token.token} of ${token.username}`}
      disabled={availability === 'disabled'}
      aria-disabled={unavailable || undefined}
      className={unavailable ? styles.unavailable : undefined}
      onClick={() => {
        if (availability === 'available') onRequestDelete({ token, index });
      }}
    >
      Delete
    </Button>
  );
}

/**
 * The trailing action column: a {@link DeleteTokenButton} per row that asks
 * for confirmation through `onRequestDelete`.
 */
function makeDeleteColumn(
  onRequestDelete: (target: DeleteTarget) => void
): DataTableColumnDef<TokenInfo> {
  return {
    id: 'actions',
    header: () => <span className={styles.visuallyHidden}>Actions</span>,
    enableSorting: false,
    meta: { align: 'right' },
    cell: (info) => (
      <DeleteTokenButton
        token={info.row.original}
        index={info.row.index}
        onRequestDelete={onRequestDelete}
      />
    ),
  };
}

/**
 * The table's columns. Only "Bot user" and "Created" (the
 * {@link SORTABLE_COLUMNS}) can be sorted, and only when `sortable` — the
 * caller re-sorts on the server. Otherwise no column is, because the table's
 * own sort would reorder only the loaded page. With `onRequestDelete`, a
 * trailing column holds each row's Delete action.
 */
function makeColumns(
  sortable: boolean,
  onRequestDelete?: (target: DeleteTarget) => void
): DataTableColumnDef<TokenInfo>[] {
  const columns: DataTableColumnDef<TokenInfo>[] = [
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
  return onRequestDelete
    ? [...columns, makeDeleteColumn(onRequestDelete)]
    : columns;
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
 * With `onDeleteToken`, each row ends in a Delete action. It opens the
 * existing delete confirmation (`DeleteTokenModal`), naming the bot user and
 * token key, and only a confirmation calls `onDeleteToken`; the dialog stays
 * open, its buttons disabled, until that settles. A successful delete is
 * reflected by the caller passing `tokens` and `totalCount` without the token
 * back, which it may do while the dialog is still open (the dialog keeps
 * naming the token); a failed one leaves the row in place and shows the error
 * above the table, with a Dismiss button. The error also goes once the
 * listing changes (`sort`, `order`, or `listingKey`) or its token is no
 * longer listed, and when the next delete is confirmed. Once the dialog has
 * closed, keyboard focus returns to the row's Delete button or, when a delete
 * removed that row, moves to the Delete button of the row now in its place
 * (the previous row's, when the last row went), or to the empty-table message
 * when no rows are left. That button may be unavailable for a moment, while
 * the caller's refresh after the delete runs (`isRefetching`); it keeps focus
 * and becomes available when the refresh lands.
 *
 * With `isPlaceholderData`, the rows are the previous listing's, shown while
 * the caller loads a new sort or filters. The table stays mounted rather than
 * giving way to a loading message, so a header that was just activated keeps
 * keyboard focus, and the sort headers stay usable. The table is marked busy
 * (`aria-busy`) and its rows dimmed, "Load more" is pending (it ignores
 * presses but keeps keyboard focus), and each row's Delete is disabled, so
 * nobody acts on rows about to be replaced. With
 * no placeholder rows (the previous listing was empty), the table body says
 * "Loading service tokens…" instead of `emptyContent`, so leaving an empty
 * filtered listing never claims the next listing is empty too.
 *
 * With `isRefetching`, the caller is refetching the same listing in the
 * background (after a delete, say). The rows stay as they are, neither dimmed
 * nor busy, but each row's Delete is unavailable and "Load more" ignores
 * clicks until the refetch lands. Both stay enabled, so a focused one keeps
 * keyboard focus.
 *
 * It is fully driven by props so Storybook can exercise it against fixtures;
 * fetching, deleting, and the loading and failure states of the list live in
 * the container (`ServiceTokenPageClient`).
 */
export default function ServiceTokensTableView({
  tokens,
  totalCount = null,
  hasMore = false,
  isLoadingMore = false,
  onLoadMore,
  isPlaceholderData = false,
  isRefetching = false,
  emptyContent = 'No service tokens exist.',
  sort = 'username',
  order = 'asc',
  listingKey,
  onSortChange,
  onDeleteToken,
}: ServiceTokensTableViewProps) {
  const shownCount = tokens.length;
  const noun = (totalCount ?? shownCount) === 1 ? 'token' : 'tokens';
  const listing = listingIdentity(sort, order, listingKey);

  // The token whose deletion is being confirmed. It outlives the dialog's
  // `open` flag so the dialog keeps naming it while it animates closed.
  const [deleteTarget, setDeleteTarget] = React.useState<DeleteTarget | null>(
    null
  );
  const [isConfirmOpen, setIsConfirmOpen] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [deleteFailure, setDeleteFailure] =
    React.useState<DeleteFailure | null>(null);

  // A failure is about one token in one listing, so drop it, adjusting state
  // during render, once the sort or filters change or the token is no longer
  // listed (another admin revoked it, say, which is why a delete answers 404).
  // `tokens` is a new array on every render, so compare keys, not the array.
  if (
    deleteFailure &&
    (deleteFailure.listing !== listing ||
      !isListed(tokens, deleteFailure.token))
  ) {
    setDeleteFailure(null);
  }

  // Where focus can be moved: the rows' Delete buttons, found under the
  // container, and the empty-table message.
  const containerRef = React.useRef<HTMLDivElement>(null);
  const emptyMessageRef = React.useRef<HTMLSpanElement>(null);
  // The target whose row takes focus when the dialog finishes closing, set
  // only as it is closed, so a stray close event (React's StrictMode remounts
  // the dialog's focus scope) moves nothing.
  const focusOnCloseRef = React.useRef<DeleteTarget | null>(null);

  /**
   * Focus `target`'s row's Delete button, or the Delete button of the row in
   * its place once it is gone (see {@link focusRowIndex}), or the empty-table
   * message when no rows are left — never the page body. The rows are read
   * from the page as it is now, which may be a render or two past the one
   * that closed the dialog.
   */
  const focusRowAction = (target: DeleteTarget) => {
    const buttons = Array.from(
      containerRef.current?.querySelectorAll<HTMLButtonElement>(
        'button[data-token-key]'
      ) ?? []
    );
    const index = focusRowIndex(
      buttons.map((button) => button.dataset.tokenKey),
      target
    );
    const element = index === null ? emptyMessageRef.current : buttons[index];
    element?.focus();
  };

  const requestDelete = React.useCallback((target: DeleteTarget) => {
    setDeleteTarget(target);
    setIsConfirmOpen(true);
  }, []);

  const closeConfirm = () => {
    focusOnCloseRef.current = deleteTarget;
    setIsConfirmOpen(false);
  };

  // The dialog has no trigger of its own to return focus to, so this places
  // it, once the dialog is gone and `tokens` reflect the delete.
  const handleCloseAutoFocus = (event: Event) => {
    const target = focusOnCloseRef.current;
    if (!target) return;
    focusOnCloseRef.current = null;
    event.preventDefault();
    focusRowAction(target);
  };

  // The dismiss button goes away with the alert, so focus moves to the failed
  // row's Delete button rather than dropping to the page body.
  const dismissDeleteFailure = () => {
    if (deleteFailure) focusRowAction(deleteFailure);
    setDeleteFailure(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !onDeleteToken) return;
    setIsDeleting(true);
    setDeleteFailure(null);
    try {
      await onDeleteToken(deleteTarget.token);
    } catch (error) {
      setDeleteFailure({
        ...deleteTarget,
        listing,
        message: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setIsDeleting(false);
      closeConfirm();
    }
  };

  const sortable = onSortChange !== undefined;
  const deletable = onDeleteToken !== undefined;
  const columns = React.useMemo(
    () => makeColumns(sortable, deletable ? requestDelete : undefined),
    [sortable, deletable, requestDelete]
  );
  const deleteAvailability: DeleteAvailability = isPlaceholderData
    ? 'disabled'
    : isRefetching
      ? 'unavailable'
      : 'available';

  // A click during a background refetch is ignored, rather than the button
  // disabled, which would drop its keyboard focus.
  const handleLoadMore =
    onLoadMore &&
    (() => {
      if (!isRefetching) onLoadMore();
    });
  const sorting: DataTableSortingState = [{ id: sort, desc: order === 'desc' }];

  const handleSortingChange = (updater: SortingUpdater) => {
    const proposed = typeof updater === 'function' ? updater(sorting) : updater;
    const next = nextSort({ sort, order }, proposed);
    onSortChange?.(next.sort, next.order);
  };

  return (
    <div
      ref={containerRef}
      className={
        isPlaceholderData
          ? [styles.container, styles.busy].join(' ')
          : styles.container
      }
      aria-busy={isPlaceholderData}
    >
      {deleteFailure && (
        <div className={styles.deleteFailure}>
          <ErrorMessage
            strategy="dynamic"
            role="alert"
            message={`Could not delete token ${deleteFailure.token.token} of ${deleteFailure.token.username}: ${deleteFailure.message}`}
          />
          <Button
            type="button"
            appearance="text"
            tone="secondary"
            size="sm"
            leadingIcon={X}
            onClick={dismissDeleteFailure}
          >
            Dismiss
          </Button>
        </div>
      )}
      <DeleteAvailabilityContext.Provider value={deleteAvailability}>
        <DataTable
          columns={columns}
          data={tokens}
          {...(sortable
            ? { sorting, onSortingChange: handleSortingChange }
            : {})}
          getRowId={(token) => token.token}
          hasMore={hasMore}
          // Pending, so ignoring presses, while the rows are placeholders:
          // their next page belongs to a listing that is about to be replaced.
          isLoadingMore={isLoadingMore || isPlaceholderData}
          onLoadMore={handleLoadMore}
          aria-label="Service tokens"
          emptyContent={
            // Focusable from script, so focus has somewhere to go when the
            // last row is deleted.
            <span ref={emptyMessageRef} tabIndex={-1}>
              {
                // Empty placeholder rows are the previous listing's emptiness,
                // so `emptyContent`, chosen for the new listing, would speak
                // too soon.
                isPlaceholderData ? LOADING_CONTENT : emptyContent
              }
            </span>
          }
        />
      </DeleteAvailabilityContext.Provider>
      {shownCount > 0 && (
        <p className={styles.count}>
          Showing {shownCount}
          {totalCount !== null ? ` of ${totalCount}` : ''} {noun}
        </p>
      )}
      {deletable && (
        <DeleteTokenModal
          isOpen={isConfirmOpen}
          tokenName={deleteTarget?.token.token ?? ''}
          username={deleteTarget?.token.username}
          onConfirm={handleConfirmDelete}
          onCancel={closeConfirm}
          isDeleting={isDeleting}
          onCloseAutoFocus={handleCloseAutoFocus}
        />
      )}
    </div>
  );
}
