import { Button, Checkbox, ErrorMessage, TextInput } from '@lsst-sqre/squared';
import { Search, X } from 'lucide-react';
import type React from 'react';
import { useId, useState } from 'react';

import type { ServiceTokenFilters as ServiceTokenFilterState } from '../../hooks/useServiceTokenFilters';
import { validateBotUserFilter } from '../../lib/tokens/botUserFilter';
import styles from './ServiceTokenFilters.module.css';

export type ServiceTokenFiltersProps = {
  /** The filters in place, from the URL ({@link useServiceTokenFilters}). */
  filters: Pick<ServiceTokenFilterState, 'username' | 'usernamePrefix'>;
  /**
   * Apply a bot-user filter: `value` as an exact username when `exact`,
   * otherwise as a username prefix. An empty `value` removes the filter. Only
   * called with a valid entry that differs from the one in place.
   */
  onBotUserChange: (value: string, exact: boolean) => void;
  /** Remove every filter at once. */
  onClearFilters: () => void;
};

/** A bot-user entry: what is in the box, and how it is matched. */
type BotUserEntry = { value: string; exact: boolean };

/** The bot-user filter in place, as the box and checkbox show it. */
function appliedEntry(
  filters: ServiceTokenFiltersProps['filters']
): BotUserEntry {
  if (filters.username !== undefined) {
    return { value: filters.username, exact: true };
  }
  return { value: filters.usernamePrefix ?? '', exact: false };
}

/** Why `entry` cannot be applied, or `null`; an empty entry clears the filter. */
function entryError({ value, exact }: BotUserEntry): string | null {
  return value ? validateBotUserFilter(value, exact) : null;
}

/** Whether applying `next` would leave the filter in place unchanged. */
function isSameEntry(next: BotUserEntry, applied: BotUserEntry): boolean {
  if (next.value !== applied.value) {
    return false;
  }
  // With no value there is no filter, whichever way it would be matched.
  return next.value === '' || next.exact === applied.exact;
}

/**
 * Presentational filter bar for the `/admin/service-tokens` listing.
 *
 * Follows `NotificationFilters`: values are seeded from `filters` and changes
 * are reported through callbacks (the container persists them to the URL).
 * Unlike the notification filters, the "Bot user" box applies on Enter or the
 * Filter button rather than per keystroke, so typing sends no request. It
 * matches bot usernames by prefix unless "Exact match" is ticked; toggling the
 * checkbox re-applies the box in the other mode, and submitting an empty box
 * removes the filter.
 *
 * An entry is validated before it is applied — exact entries as whole bot
 * usernames, prefixes against Gafaelfawr's username characters and a 64
 * character cap — and an invalid one is shown as an inline error instead. A
 * filter in `filters` that is itself invalid (a hand-edited URL) is shown the
 * same way.
 *
 * The box keeps what the user typed until `filters` changes from outside
 * (Back / Forward, or "Clear filters"), when it re-seeds from the new value.
 *
 * Other filter controls belong in the `controls` row, between the bot-user
 * form and "Clear filters".
 */
export default function ServiceTokenFilters({
  filters,
  onBotUserChange,
  onClearFilters,
}: ServiceTokenFiltersProps) {
  const inputId = useId();
  const errorId = `${inputId}-error`;

  const applied = appliedEntry(filters);
  const [seededFrom, setSeededFrom] = useState(applied);
  const [draft, setDraft] = useState(applied.value);
  const [exact, setExact] = useState(applied.exact);
  const [error, setError] = useState(() => entryError(applied));

  // Re-seed the box when the filter in place changes from outside, adjusting
  // state during render rather than remounting so focus is kept.
  if (
    applied.value !== seededFrom.value ||
    applied.exact !== seededFrom.exact
  ) {
    setSeededFrom(applied);
    setDraft(applied.value);
    setExact(applied.exact);
    setError(entryError(applied));
  }

  const apply = (next: BotUserEntry) => {
    const nextError = entryError(next);
    setError(nextError);
    if (nextError === null && !isSameEntry(next, applied)) {
      onBotUserChange(next.value, next.exact);
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = draft.trim();
    setDraft(value);
    apply({ value, exact });
  };

  const handleExactChange = (checked: boolean | 'indeterminate') => {
    const nextExact = checked === true;
    setExact(nextExact);
    apply({ value: draft.trim(), exact: nextExact });
  };

  const handleClear = () => {
    setDraft('');
    setExact(false);
    setError(null);
    onClearFilters();
  };

  return (
    <div className={styles.container}>
      <div className={styles.controls}>
        <form
          className={styles.filterGroup}
          aria-label="Filter service tokens by bot user"
          onSubmit={handleSubmit}
          noValidate
        >
          <label htmlFor={inputId} className={styles.filterLabel}>
            Bot user
          </label>
          <div className={styles.botUserControls}>
            <TextInput
              id={inputId}
              type="text"
              size="sm"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={exact ? 'bot-username' : 'Username prefix'}
              appearance={error ? 'error' : 'default'}
              aria-describedby={error ? errorId : undefined}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
            />
            <Checkbox
              size="sm"
              label="Exact match"
              checked={exact}
              onCheckedChange={handleExactChange}
            />
            <Button
              type="submit"
              appearance="outline"
              tone="secondary"
              size="sm"
              leadingIcon={Search}
            >
              Filter
            </Button>
          </div>
        </form>

        <div className={styles.action}>
          <Button
            appearance="outline"
            tone="secondary"
            size="sm"
            leadingIcon={X}
            onClick={handleClear}
          >
            Clear filters
          </Button>
        </div>
      </div>
      <ErrorMessage
        id={errorId}
        message={error ?? undefined}
        strategy="dynamic"
      />
    </div>
  );
}
