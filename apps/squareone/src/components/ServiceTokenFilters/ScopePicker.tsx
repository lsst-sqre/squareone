import { Button, Checkbox, Popover, TextInput } from '@lsst-sqre/squared';
import { ChevronDown } from 'lucide-react';
import type React from 'react';
import { useId, useState } from 'react';

import styles from './ScopePicker.module.css';

export type ScopePickerProps = {
  /** The scopes the checklist offers, in order. */
  availableScopes: readonly string[];
  /**
   * The scopes ticked in the checklist. A selected scope that is not in
   * `availableScopes`, or that the "Filter scopes" text hides, stays selected;
   * the picker only does not list it.
   */
  selectedScopes: readonly string[];
  /** Called when `scope` is ticked (`checked`) or unticked. */
  onScopeCheckedChange: (scope: string, checked: boolean) => void;
  /** A ref to the "Scopes" button, so focus can be moved back to it. */
  triggerRef?: React.Ref<HTMLButtonElement>;
};

/**
 * The "Scopes" control of `ServiceTokenFilters`: a "Scopes" button that opens
 * a popover (squared `Popover`) holding a "Filter scopes" text box over a
 * checklist of `availableScopes`.
 *
 * Opening the picker focuses the text box. Typing narrows the checklist to the
 * scopes containing the text, ignoring case; the text is only a way to find a
 * scope, so it reports nothing, and it is cleared when the picker closes. Each
 * tick or untick is reported at once and the picker stays open. Escape or a
 * click outside closes it and returns focus to the "Scopes" button.
 *
 * The checklist scrolls on its own below the text box when it is taller than
 * the room it is given, so the text box stays in view.
 */
export default function ScopePicker({
  availableScopes,
  selectedScopes,
  onScopeCheckedChange,
  triggerRef,
}: ScopePickerProps) {
  const headingId = useId();

  return (
    <Popover>
      <Popover.Trigger asChild>
        <Button
          ref={triggerRef}
          appearance="outline"
          tone="secondary"
          size="sm"
          trailingIcon={ChevronDown}
        >
          Scopes
        </Button>
      </Popover.Trigger>
      <Popover.Content className={styles.content} aria-labelledby={headingId}>
        <p id={headingId} className={styles.heading}>
          Tokens holding all of
        </p>
        {availableScopes.length === 0 ? (
          <p className={styles.message}>No scopes to choose from</p>
        ) : (
          <ScopeChecklist
            availableScopes={availableScopes}
            selectedScopes={selectedScopes}
            onScopeCheckedChange={onScopeCheckedChange}
          />
        )}
      </Popover.Content>
    </Popover>
  );
}

/**
 * The "Filter scopes" box and the checklist it narrows.
 *
 * It holds the text itself: `Popover.Content` unmounts it when the picker
 * closes, which clears the text for the next visit.
 */
function ScopeChecklist({
  availableScopes,
  selectedScopes,
  onScopeCheckedChange,
}: Omit<ScopePickerProps, 'triggerRef'>) {
  const [query, setQuery] = useState('');
  const listedScopes = matchScopes(availableScopes, query);

  return (
    <>
      <TextInput
        className={styles.filterBox}
        type="text"
        size="sm"
        aria-label="Filter scopes"
        placeholder="Filter scopes"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        data-1p-ignore
        data-form-type="other"
      />
      {listedScopes.length === 0 ? (
        <p className={styles.message}>No scopes match “{query.trim()}”</p>
      ) : (
        <ul className={styles.checklist}>
          {listedScopes.map((scope) => (
            <li key={scope} className={styles.item}>
              <Checkbox
                size="sm"
                label={scope}
                checked={selectedScopes.includes(scope)}
                onCheckedChange={(checked) =>
                  onScopeCheckedChange(scope, checked === true)
                }
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/**
 * The scopes of `scopes` that contain `text`, ignoring case and any spaces
 * around it, in their order; all of them when `text` is blank.
 */
function matchScopes(
  scopes: readonly string[],
  text: string
): readonly string[] {
  const needle = text.trim().toLowerCase();
  if (needle === '') {
    return scopes;
  }
  return scopes.filter((scope) => scope.toLowerCase().includes(needle));
}
