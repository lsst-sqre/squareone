import { Button, Checkbox, ErrorMessage, TextInput } from '@lsst-sqre/squared';
import { Search, X } from 'lucide-react';
import type React from 'react';
import { useId, useRef, useState } from 'react';

import type { ServiceTokenFilters as ServiceTokenFilterState } from '../../hooks/useServiceTokenFilters';
import { validateBotUserFilter } from '../../lib/tokens/botUserFilter';
import { TokenScopeBadge } from '../TokenHistory/TokenScopeBadge';
import ScopePicker from './ScopePicker';
import styles from './ServiceTokenFilters.module.css';

export type ServiceTokenFiltersProps = {
  /** The filters in place, from the URL ({@link useServiceTokenFilters}). */
  filters: Pick<
    ServiceTokenFilterState,
    'username' | 'usernamePrefix' | 'scopes'
  >;
  /**
   * The scopes the "Scopes" picker offers, in order: the scopes configured in
   * Gafaelfawr (its login info's `config.scopes`).
   */
  availableScopes: readonly string[];
  /**
   * Apply a bot-user filter: `value` as an exact username when `exact`,
   * otherwise as a username prefix. An empty `value` removes the filter. Only
   * called with a valid entry that differs from the one in place.
   */
  onBotUserChange: (value: string, exact: boolean) => void;
  /**
   * Apply a scope filter: list only the tokens holding every one of `scopes`.
   * Called with the whole new selection each time a scope is ticked, unticked,
   * or removed, including any earlier changes `filters` does not show yet; an
   * empty list removes the filter.
   */
  onScopesChange: (scopes: string[]) => void;
  /**
   * Remove every filter at once, including any reported through
   * `onScopesChange` or `onBotUserChange` that `filters` does not show yet.
   * The bot-user box and the scope selection are emptied at once.
   */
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

/** The scope selection when `filters` has none. */
const NO_SCOPES: readonly string[] = [];

/**
 * The "Scopes" selection as the picker and the badges show it, which runs ahead
 * of `filters` while the URL catches up to what was reported.
 */
type ScopeSelection = {
  /** `filters.scopes` as last seen, to notice when the URL changes. */
  seededFrom: readonly string[];
  /** The selection shown, and the one the next toggle builds on. */
  selected: readonly string[];
  /**
   * The selections reported through `onScopesChange` that the URL has not
   * reached yet, oldest first.
   */
  pending: readonly (readonly string[])[];
};

/** Whether two scope selections hold the same scopes in the same order. */
function isSameScopes(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((scope, index) => scope === b[index]);
}

/** A selection that shows the URL's `scopes`, with nothing pending. */
function seedScopes(scopes: readonly string[]): ScopeSelection {
  return { seededFrom: scopes, selected: scopes, pending: [] };
}

/**
 * Follow the URL's scopes to `scopes`. If the URL has caught up to one of the
 * pending selections, that one and any older ones are done, and the selection
 * shown stays where the later ticks put it. Anything else is a change from
 * outside (Back / Forward, "Clear filters", a hand-edited URL), which the
 * selection re-seeds from.
 */
function followUrlScopes(
  selection: ScopeSelection,
  scopes: readonly string[]
): ScopeSelection {
  const reached = selection.pending.findIndex((pending) =>
    isSameScopes(pending, scopes)
  );
  if (reached === -1) {
    return seedScopes(scopes);
  }
  return {
    seededFrom: scopes,
    selected: selection.selected,
    pending: selection.pending.slice(reached + 1),
  };
}

/**
 * Show `scopes`, reported through `onScopesChange`, until the URL has them.
 *
 * Reporting the scopes already in the URL leaves nothing pending: Next.js
 * drops a navigation still in flight when another starts, so the earlier
 * selections will never reach the URL, and this one does not change it. Were
 * they kept, a later Back / Forward to one of them would pass for the URL
 * catching up, and the selection would not follow it.
 */
function reportScopes(
  selection: ScopeSelection,
  scopes: readonly string[]
): ScopeSelection {
  return {
    ...selection,
    selected: scopes,
    pending: isSameScopes(scopes, selection.seededFrom)
      ? []
      : [...selection.pending, scopes],
  };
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
 * usernames, prefixes against Gafaelfawr's username characters, and either
 * against a 64 character cap — and an invalid one is shown as an inline error
 * instead. A filter in `filters` that is itself invalid (a hand-edited URL) is
 * shown the same way.
 *
 * The box keeps what the user typed until `filters` changes from outside
 * (Back / Forward, or "Clear filters"), when it re-seeds from the new value.
 * "Exact match" follows a new filter too, but stays as it is when the filter
 * is removed, since the URL cannot record how an absent filter is matched; the
 * next entry is then matched the same way. "Clear filters" unticks it.
 *
 * The "Scopes" button opens a picker ({@link ScopePicker}): a checklist of
 * `availableScopes` under a "Filter scopes" text box that narrows it, which
 * only helps find a scope and is never applied. Each tick or untick applies at
 * once and the picker stays open, so several scopes can be picked in one
 * visit. A token must hold **all** of the selected scopes (Gafaelfawr ANDs
 * them), which the picker and the selection both say. The selected scopes are
 * shown beneath the controls as badges, each with a remove button; that
 * includes a scope from the URL that is not in `availableScopes`, which the
 * picker does not list, and a selected scope the picker's text hides.
 *
 * The scopes are shown from a local selection that runs ahead of `filters`.
 * The URL only follows a reported selection after its navigation's server
 * round trip, so a tick shows at once, and each tick, untick, or badge removal
 * builds on the selection shown rather than on `filters`; a second tick made
 * before the URL catches up keeps the first. `onScopesChange` still gets the
 * whole new selection each time. The URL catching up to an earlier selection
 * leaves the later ticks in place, while any other change to `filters.scopes`
 * (Back / Forward, a hand-edited URL) re-seeds the selection from it, as the
 * bot-user box does.
 *
 * "Clear filters" empties the selection at once, as it empties the bot-user
 * box, including a tick that has not reached the URL yet: the clear's
 * navigation drops the tick's, so `filters.scopes` would never change to
 * re-seed it, and the badge would stay over a list it does not filter. Any
 * other change made before the URL catches up — a sort, a bot-user filter —
 * is expected to carry the ticks still on their way (as
 * {@link useServiceTokenFilters} does), so the URL then reaches the selection
 * shown. Either way, once no navigation is in flight the selection matches the
 * URL.
 *
 * Other filter controls belong in the `controls` row, between the "Scopes"
 * picker and "Clear filters".
 */
export default function ServiceTokenFilters({
  filters,
  availableScopes,
  onBotUserChange,
  onScopesChange,
  onClearFilters,
}: ServiceTokenFiltersProps) {
  const inputId = useId();
  const errorId = `${inputId}-error`;
  const scopesTriggerRef = useRef<HTMLButtonElement>(null);

  // Follow the URL's scopes when they change, adjusting state during render
  // like the bot-user box below.
  const urlScopes = filters.scopes ?? NO_SCOPES;
  const [scopeSelection, setScopeSelection] = useState(() =>
    seedScopes(urlScopes)
  );
  if (!isSameScopes(urlScopes, scopeSelection.seededFrom)) {
    setScopeSelection(followUrlScopes(scopeSelection, urlScopes));
  }
  const selectedScopes = scopeSelection.selected;

  const applied = appliedEntry(filters);
  const [seededFrom, setSeededFrom] = useState(applied);
  const [draft, setDraft] = useState(applied.value);
  const [exact, setExact] = useState(applied.exact);
  const [error, setError] = useState(() => entryError(applied));

  // Re-seed the box when the filter in place changes from outside, adjusting
  // state during render rather than remounting so focus is kept. The URL cannot
  // say how an absent filter was matched, so removing the filter leaves "Exact
  // match" as it is; "Clear filters" unticks it itself.
  if (
    applied.value !== seededFrom.value ||
    applied.exact !== seededFrom.exact
  ) {
    setSeededFrom(applied);
    setDraft(applied.value);
    if (applied.value !== '') {
      setExact(applied.exact);
    }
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

  // Every change builds on the selection shown, not on `filters`: the URL only
  // follows a change after its navigation's server round trip, so a second
  // tick built on it would drop the first.
  const changeScopes = (scopes: string[]) => {
    setScopeSelection((selection) => reportScopes(selection, scopes));
    onScopesChange(scopes);
  };

  const handleScopeCheckedChange = (scope: string, checked: boolean) => {
    changeScopes(
      checked
        ? [...selectedScopes, scope]
        : selectedScopes.filter((selected) => selected !== scope)
    );
  };

  // The removed badge's button goes away with it, so focus moves to the
  // "Scopes" button rather than being dropped on the page.
  const handleRemoveScope = (scope: string) => {
    changeScopes(selectedScopes.filter((selected) => selected !== scope));
    scopesTriggerRef.current?.focus();
  };

  // The scope selection is emptied at once, as a report of no scopes, so a
  // tick whose navigation the clear's drops is not left showing over a list
  // that ignores it, and the URL reaching the clear is not taken for a change
  // from outside.
  const handleClear = () => {
    setDraft('');
    setExact(false);
    setError(null);
    setScopeSelection((selection) => reportScopes(selection, NO_SCOPES));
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
              data-1p-ignore
              data-form-type="other"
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
          <ScopePicker
            triggerRef={scopesTriggerRef}
            availableScopes={availableScopes}
            selectedScopes={selectedScopes}
            onScopeCheckedChange={handleScopeCheckedChange}
          />
        </div>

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
      {selectedScopes.length > 0 && (
        <div className={styles.selectedScopes}>
          <span className={styles.selectedScopesLabel}>
            Tokens holding all of:
          </span>
          <ul className={styles.scopeBadges} aria-label="Selected scopes">
            {selectedScopes.map((scope) => (
              <li key={scope}>
                <TokenScopeBadge scope={scope}>
                  {scope}
                  <button
                    type="button"
                    className={styles.removeScope}
                    aria-label={`Remove scope ${scope}`}
                    onClick={() => handleRemoveScope(scope)}
                  >
                    <X aria-hidden="true" />
                  </button>
                </TokenScopeBadge>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
