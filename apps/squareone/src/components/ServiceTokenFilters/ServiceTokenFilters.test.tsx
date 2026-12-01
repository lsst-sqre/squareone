import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import ServiceTokenFilters, {
  type ServiceTokenFiltersProps,
} from './ServiceTokenFilters';

/** A well-formed bot username one character over the 64-character cap. */
const TOO_LONG_BOT_USERNAME = `bot-${'a'.repeat(61)}`;

/** The scopes Gafaelfawr's login info lists, in its order. */
const CONFIGURED_SCOPES = [
  'admin:token',
  'exec:notebook',
  'exec:portal',
  'read:image',
  'read:tap',
];

function renderFilters(overrides: Partial<ServiceTokenFiltersProps> = {}) {
  const props: ServiceTokenFiltersProps = {
    filters: {},
    availableScopes: CONFIGURED_SCOPES,
    onBotUserChange: vi.fn(),
    onScopesChange: vi.fn(),
    onClearFilters: vi.fn(),
    ...overrides,
  };
  const view = render(<ServiceTokenFilters {...props} />);
  return { ...props, ...view };
}

/** Re-render with new `filters`, as when the URL changes. */
function setUrlFilters(
  rendered: ReturnType<typeof renderFilters>,
  filters: ServiceTokenFiltersProps['filters']
) {
  rendered.rerender(
    <ServiceTokenFilters
      filters={filters}
      availableScopes={rendered.availableScopes}
      onBotUserChange={rendered.onBotUserChange}
      onScopesChange={rendered.onScopesChange}
      onClearFilters={rendered.onClearFilters}
    />
  );
}

const botUserBox = () => screen.getByRole('textbox', { name: 'Bot user' });
const exactMatch = () => screen.getByRole('checkbox', { name: 'Exact match' });
const scopesTrigger = () => screen.getByRole('button', { name: 'Scopes' });
/** The open "Scopes" picker, named by its "Tokens holding all of" heading. */
const scopePicker = () =>
  screen.getByRole('dialog', { name: 'Tokens holding all of' });
const scopeFilterBox = () =>
  within(scopePicker()).getByRole('textbox', { name: 'Filter scopes' });
const scopeItem = (name: string) =>
  within(scopePicker()).getByRole('checkbox', { name });
/** The scopes the open picker lists, in order. */
const listedScopes = () =>
  within(scopePicker())
    .queryAllByRole('checkbox')
    .map((item) => item.closest('li')?.textContent);
const selectedScopes = () =>
  screen.queryByRole('list', { name: /selected scopes/i });

describe('ServiceTokenFilters', () => {
  it('renders an empty bot-user box, matching by prefix', () => {
    renderFilters();

    expect(botUserBox()).toHaveValue('');
    expect(exactMatch()).not.toBeChecked();
    expect(
      screen.getByRole('button', { name: /clear filters/i })
    ).toBeInTheDocument();
  });

  it('shows a prefix filter from the URL', () => {
    renderFilters({ filters: { usernamePrefix: 'bot-mo' } });

    expect(botUserBox()).toHaveValue('bot-mo');
    expect(exactMatch()).not.toBeChecked();
  });

  it('shows an exact filter from the URL', () => {
    renderFilters({ filters: { username: 'bot-mobu' } });

    expect(botUserBox()).toHaveValue('bot-mobu');
    expect(exactMatch()).toBeChecked();
  });

  it('keeps the bot-user box out of password managers and autofill', () => {
    renderFilters();

    expect(botUserBox()).toHaveAttribute('autocomplete', 'off');
    expect(botUserBox()).toHaveAttribute('data-1p-ignore');
    expect(botUserBox()).toHaveAttribute('data-form-type', 'other');
  });

  it('does not apply the box while typing', async () => {
    const { onBotUserChange } = renderFilters();

    await userEvent.type(botUserBox(), 'bot-mo');

    expect(onBotUserChange).not.toHaveBeenCalled();
  });

  it('applies the box as a prefix on Enter', async () => {
    const { onBotUserChange } = renderFilters();

    await userEvent.type(botUserBox(), 'bot-mo{Enter}');

    expect(onBotUserChange).toHaveBeenCalledExactlyOnceWith('bot-mo', false);
  });

  it('applies the box from the Filter button', async () => {
    const { onBotUserChange } = renderFilters();

    await userEvent.type(botUserBox(), 'bot-mo');
    await userEvent.click(screen.getByRole('button', { name: 'Filter' }));

    expect(onBotUserChange).toHaveBeenCalledExactlyOnceWith('bot-mo', false);
  });

  it('trims the entry before applying it', async () => {
    const { onBotUserChange } = renderFilters();

    await userEvent.type(botUserBox(), '  bot-mo {Enter}');

    expect(onBotUserChange).toHaveBeenCalledExactlyOnceWith('bot-mo', false);
  });

  it('re-applies the current value as an exact username when Exact match is ticked', async () => {
    const { onBotUserChange } = renderFilters({
      filters: { usernamePrefix: 'bot-mobu' },
    });

    await userEvent.click(exactMatch());

    expect(onBotUserChange).toHaveBeenCalledExactlyOnceWith('bot-mobu', true);
  });

  it('re-applies the current value as a prefix when Exact match is unticked', async () => {
    const { onBotUserChange } = renderFilters({
      filters: { username: 'bot-mobu' },
    });

    await userEvent.click(exactMatch());

    expect(onBotUserChange).toHaveBeenCalledExactlyOnceWith('bot-mobu', false);
  });

  it('applies a typed entry as an exact username when Exact match is ticked first', async () => {
    const { onBotUserChange } = renderFilters();

    await userEvent.click(exactMatch());
    await userEvent.type(botUserBox(), 'bot-mobu{Enter}');

    expect(onBotUserChange).toHaveBeenCalledExactlyOnceWith('bot-mobu', true);
  });

  it('shows an inline error for an invalid prefix and applies nothing', async () => {
    const { onBotUserChange } = renderFilters();

    await userEvent.type(botUserBox(), 'Bot_X{Enter}');

    expect(onBotUserChange).not.toHaveBeenCalled();
    expect(
      screen.getByText(/lowercase letters, digits, and hyphens/)
    ).toBeInTheDocument();
    expect(botUserBox()).toHaveAttribute('aria-invalid', 'true');
    expect(botUserBox()).toHaveAccessibleDescription(
      /lowercase letters, digits, and hyphens/
    );
  });

  it('checks an exact entry with the bot-username rules', async () => {
    const { onBotUserChange } = renderFilters();

    await userEvent.click(exactMatch());
    await userEvent.type(botUserBox(), 'mobu{Enter}');

    expect(onBotUserChange).not.toHaveBeenCalled();
    expect(screen.getByText(/must start with "bot-"/)).toBeInTheDocument();
  });

  it('shows an inline error for an over-long exact entry and applies nothing', async () => {
    const { onBotUserChange } = renderFilters();

    await userEvent.click(exactMatch());
    await userEvent.type(botUserBox(), `${TOO_LONG_BOT_USERNAME}{Enter}`);

    expect(onBotUserChange).not.toHaveBeenCalled();
    expect(botUserBox()).toHaveAttribute('aria-invalid', 'true');
    expect(botUserBox()).toHaveAccessibleDescription(/64 characters/);
  });

  it('shows an inline error for an over-long exact filter from the URL', () => {
    renderFilters({ filters: { username: TOO_LONG_BOT_USERNAME } });

    expect(botUserBox()).toHaveValue(TOO_LONG_BOT_USERNAME);
    expect(exactMatch()).toBeChecked();
    expect(botUserBox()).toHaveAccessibleDescription(/64 characters/);
  });

  it('shows an inline error when Exact match makes the entry invalid', async () => {
    const { onBotUserChange } = renderFilters({
      filters: { usernamePrefix: 'bot-' },
    });

    await userEvent.click(exactMatch());

    expect(onBotUserChange).not.toHaveBeenCalled();
    expect(botUserBox()).toHaveAttribute('aria-invalid', 'true');
  });

  it('shows an inline error for an invalid filter from the URL', () => {
    renderFilters({ filters: { usernamePrefix: 'Bot_X' } });

    expect(botUserBox()).toHaveValue('Bot_X');
    expect(
      screen.getByText(/lowercase letters, digits, and hyphens/)
    ).toBeInTheDocument();
    expect(botUserBox()).toHaveAttribute('aria-invalid', 'true');
  });

  it('clears the error once a corrected entry is applied', async () => {
    const { onBotUserChange } = renderFilters();

    await userEvent.type(botUserBox(), 'Bot_X{Enter}');
    await userEvent.clear(botUserBox());
    await userEvent.type(botUserBox(), 'bot-x{Enter}');

    expect(onBotUserChange).toHaveBeenCalledExactlyOnceWith('bot-x', false);
    expect(screen.queryByText(/lowercase letters/)).not.toBeInTheDocument();
    expect(botUserBox()).toHaveAttribute('aria-invalid', 'false');
  });

  it('removes the filter when an empty box is submitted', async () => {
    const { onBotUserChange } = renderFilters({
      filters: { usernamePrefix: 'bot-mo' },
    });

    await userEvent.clear(botUserBox());
    await userEvent.type(botUserBox(), '{Enter}');

    expect(onBotUserChange).toHaveBeenCalledExactlyOnceWith('', false);
  });

  it('does nothing when an empty box is submitted without a filter', async () => {
    const { onBotUserChange } = renderFilters();

    await userEvent.type(botUserBox(), '{Enter}');

    expect(onBotUserChange).not.toHaveBeenCalled();
  });

  it('does not re-apply the filter already in place', async () => {
    const { onBotUserChange } = renderFilters({
      filters: { usernamePrefix: 'bot-mo' },
    });

    await userEvent.type(botUserBox(), '{Enter}');

    expect(onBotUserChange).not.toHaveBeenCalled();
  });

  it('clears the filters and resets the box from "Clear filters"', async () => {
    const rendered = renderFilters({ filters: { username: 'bot-mobu' } });

    await userEvent.click(
      screen.getByRole('button', { name: /clear filters/i })
    );

    expect(rendered.onClearFilters).toHaveBeenCalledTimes(1);
    expect(botUserBox()).toHaveValue('');
    expect(exactMatch()).not.toBeChecked();

    // Still unticked once the URL has no filter.
    setUrlFilters(rendered, {});
    expect(exactMatch()).not.toBeChecked();
  });

  it('drops a pending inline error from "Clear filters"', async () => {
    renderFilters();

    await userEvent.type(botUserBox(), 'Bot_X{Enter}');
    await userEvent.click(
      screen.getByRole('button', { name: /clear filters/i })
    );

    expect(screen.queryByText(/lowercase letters/)).not.toBeInTheDocument();
    expect(botUserBox()).toHaveValue('');
  });

  it('follows the URL when the filter changes from outside (Back / Forward)', () => {
    const rendered = renderFilters({ filters: { usernamePrefix: 'bot-mo' } });

    setUrlFilters(rendered, { username: 'bot-mobu' });
    expect(botUserBox()).toHaveValue('bot-mobu');
    expect(exactMatch()).toBeChecked();

    setUrlFilters(rendered, { usernamePrefix: 'bot-mo' });
    expect(botUserBox()).toHaveValue('bot-mo');
    expect(exactMatch()).not.toBeChecked();
  });

  it('empties the box but leaves "Exact match" when the filter is removed from outside', () => {
    const rendered = renderFilters({ filters: { username: 'mobu' } });

    // The URL cannot say how an absent filter is matched.
    setUrlFilters(rendered, {});

    expect(botUserBox()).toHaveValue('');
    expect(botUserBox()).toHaveAttribute('aria-invalid', 'false');
    expect(exactMatch()).toBeChecked();
  });

  it('keeps "Exact match" ticked when the box removes an exact filter', async () => {
    const rendered = renderFilters({ filters: { username: 'bot-mobu' } });

    await userEvent.clear(botUserBox());
    await userEvent.type(botUserBox(), '{Enter}');
    expect(rendered.onBotUserChange).toHaveBeenCalledExactlyOnceWith('', true);
    setUrlFilters(rendered, {});

    expect(botUserBox()).toHaveValue('');
    expect(exactMatch()).toBeChecked();
  });

  it('applies the next entry as an exact username after the box removes an exact filter', async () => {
    const rendered = renderFilters({ filters: { username: 'bot-mobu' } });

    await userEvent.clear(botUserBox());
    await userEvent.type(botUserBox(), '{Enter}');
    setUrlFilters(rendered, {});
    await userEvent.type(botUserBox(), 'bot-nublado{Enter}');

    expect(rendered.onBotUserChange).toHaveBeenLastCalledWith(
      'bot-nublado',
      true
    );
  });

  it('keeps "Exact match" ticked when it is ticked on a cleared box', async () => {
    const rendered = renderFilters({ filters: { usernamePrefix: 'bot-mo' } });

    await userEvent.clear(botUserBox());
    await userEvent.click(exactMatch());
    expect(rendered.onBotUserChange).toHaveBeenCalledExactlyOnceWith('', true);
    setUrlFilters(rendered, {});

    expect(exactMatch()).toBeChecked();
  });

  it('keeps "Exact match" ticked when it is ticked on an empty box without a filter', async () => {
    const { onBotUserChange } = renderFilters();

    await userEvent.click(exactMatch());

    expect(onBotUserChange).not.toHaveBeenCalled();
    expect(exactMatch()).toBeChecked();
  });

  it('keeps an unsubmitted entry while the URL is unchanged', async () => {
    const { rerender, onBotUserChange, onClearFilters } = renderFilters({
      filters: { usernamePrefix: 'bot-mo' },
    });

    await userEvent.type(botUserBox(), 'bu');
    rerender(
      <ServiceTokenFilters
        filters={{ usernamePrefix: 'bot-mo' }}
        availableScopes={CONFIGURED_SCOPES}
        onBotUserChange={onBotUserChange}
        onScopesChange={vi.fn()}
        onClearFilters={onClearFilters}
      />
    );

    expect(botUserBox()).toHaveValue('bot-mobu');
  });
});

describe('ServiceTokenFilters scopes', () => {
  it('opens a picker listing the configured scopes, unchecked, when none is selected', async () => {
    renderFilters();

    await userEvent.click(scopesTrigger());

    expect(listedScopes()).toEqual(CONFIGURED_SCOPES);
    for (const item of within(scopePicker()).getAllByRole('checkbox')) {
      expect(item).not.toBeChecked();
    }
  });

  it('focuses the "Filter scopes" box when the picker opens', async () => {
    renderFilters();

    await userEvent.click(scopesTrigger());

    expect(scopeFilterBox()).toHaveFocus();
    expect(scopeFilterBox()).toHaveValue('');
  });

  it('narrows the checklist to the scopes containing the typed text', async () => {
    renderFilters();

    await userEvent.click(scopesTrigger());
    await userEvent.type(scopeFilterBox(), 'exec');

    expect(listedScopes()).toEqual(['exec:notebook', 'exec:portal']);
  });

  it('matches the typed text regardless of case', async () => {
    renderFilters();

    await userEvent.click(scopesTrigger());
    await userEvent.type(scopeFilterBox(), 'TAP');

    expect(listedScopes()).toEqual(['read:tap']);
  });

  it('lists every scope again when the text is cleared', async () => {
    renderFilters();

    await userEvent.click(scopesTrigger());
    await userEvent.type(scopeFilterBox(), 'tap');
    await userEvent.clear(scopeFilterBox());

    expect(listedScopes()).toEqual(CONFIGURED_SCOPES);
  });

  it('says so when no scope matches the text', async () => {
    renderFilters();

    await userEvent.click(scopesTrigger());
    await userEvent.type(scopeFilterBox(), 'nothing');

    expect(listedScopes()).toEqual([]);
    expect(
      within(scopePicker()).getByText(/no scopes match/i)
    ).toBeInTheDocument();
  });

  it('applies nothing while the text is typed', async () => {
    const { onScopesChange, onBotUserChange, onClearFilters } = renderFilters();

    await userEvent.click(scopesTrigger());
    await userEvent.type(scopeFilterBox(), 'tap{Enter}');

    expect(onScopesChange).not.toHaveBeenCalled();
    expect(onBotUserChange).not.toHaveBeenCalled();
    expect(onClearFilters).not.toHaveBeenCalled();
  });

  it('clears the text when the picker is opened again', async () => {
    renderFilters();
    const trigger = scopesTrigger();

    await userEvent.click(trigger);
    await userEvent.type(scopeFilterBox(), 'tap');
    await userEvent.keyboard('{Escape}');
    await userEvent.click(trigger);

    expect(scopeFilterBox()).toHaveValue('');
    expect(listedScopes()).toEqual(CONFIGURED_SCOPES);
  });

  it('keeps a selected scope the text hides selected, with its badge', async () => {
    const { onScopesChange } = renderFilters({
      filters: { scopes: ['exec:notebook'] },
    });

    await userEvent.click(scopesTrigger());
    await userEvent.type(scopeFilterBox(), 'tap');
    await userEvent.click(scopeItem('read:tap'));

    expect(onScopesChange).toHaveBeenCalledExactlyOnceWith([
      'exec:notebook',
      'read:tap',
    ]);
    await userEvent.keyboard('{Escape}');
    expect(
      within(selectedScopes() as HTMLElement)
        .getAllByRole('listitem')
        .map((item) => item.textContent)
    ).toEqual(['exec:notebook', 'read:tap']);
  });

  it('keeps the filter box out of password managers and autofill', async () => {
    renderFilters();

    await userEvent.click(scopesTrigger());

    expect(scopeFilterBox()).toHaveAttribute('autocomplete', 'off');
    expect(scopeFilterBox()).toHaveAttribute('data-1p-ignore');
    expect(scopeFilterBox()).toHaveAttribute('data-form-type', 'other');
  });

  it('ticks a scope from the keyboard: Tab into the list, Space to toggle', async () => {
    const { onScopesChange } = renderFilters();

    await userEvent.click(scopesTrigger());
    await userEvent.tab();
    expect(scopeItem('admin:token')).toHaveFocus();
    await userEvent.tab();
    await userEvent.keyboard(' ');

    expect(onScopesChange).toHaveBeenCalledExactlyOnceWith(['exec:notebook']);
    expect(scopeItem('exec:notebook')).toBeChecked();
  });

  it('closes with Escape and returns focus to the Scopes button', async () => {
    renderFilters();
    const trigger = scopesTrigger();

    await userEvent.click(trigger);
    await userEvent.type(scopeFilterBox(), 'tap');
    await userEvent.keyboard('{Escape}');

    expect(
      screen.queryByRole('dialog', { name: 'Tokens holding all of' })
    ).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it('checks the scopes already in the filter', async () => {
    renderFilters({ filters: { scopes: ['read:tap', 'exec:notebook'] } });

    await userEvent.click(scopesTrigger());

    expect(scopeItem('read:tap')).toBeChecked();
    expect(scopeItem('exec:notebook')).toBeChecked();
    expect(scopeItem('admin:token')).not.toBeChecked();
  });

  it('says that a token must hold all of the selected scopes', async () => {
    renderFilters();

    await userEvent.click(scopesTrigger());

    expect(
      within(scopePicker()).getByText(/holding all of/i)
    ).toBeInTheDocument();
  });

  it('applies a ticked scope at once, keeping the picker open', async () => {
    const { onScopesChange } = renderFilters();
    // Captured first: the open picker hides the rest of the page from the
    // accessibility tree.
    const trigger = scopesTrigger();

    await userEvent.click(trigger);
    await userEvent.click(scopeItem('read:tap'));

    expect(onScopesChange).toHaveBeenCalledExactlyOnceWith(['read:tap']);
    expect(scopePicker()).toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
  });

  it('adds a ticked scope to those already selected', async () => {
    const { onScopesChange } = renderFilters({
      filters: { scopes: ['read:tap'] },
    });

    await userEvent.click(scopesTrigger());
    await userEvent.click(scopeItem('exec:notebook'));

    expect(onScopesChange).toHaveBeenCalledExactlyOnceWith([
      'read:tap',
      'exec:notebook',
    ]);
  });

  it('removes an unticked scope', async () => {
    const { onScopesChange } = renderFilters({
      filters: { scopes: ['read:tap', 'exec:notebook'] },
    });

    await userEvent.click(scopesTrigger());
    await userEvent.click(scopeItem('read:tap'));

    expect(onScopesChange).toHaveBeenCalledExactlyOnceWith(['exec:notebook']);
  });

  it('shows no selected-scope badges without a scope filter', () => {
    renderFilters();

    expect(selectedScopes()).not.toBeInTheDocument();
  });

  it('shows each selected scope as a badge under an all-of label', () => {
    renderFilters({ filters: { scopes: ['read:tap', 'exec:notebook'] } });

    const list = selectedScopes();
    expect(list).toBeInTheDocument();
    expect(
      within(list as HTMLElement)
        .getAllByRole('listitem')
        .map((item) => item.textContent)
    ).toEqual(['read:tap', 'exec:notebook']);
    expect(screen.getByText(/holding all of/i)).toBeInTheDocument();
  });

  it('removes a scope from its badge', async () => {
    const { onScopesChange } = renderFilters({
      filters: { scopes: ['read:tap', 'exec:notebook'] },
    });

    await userEvent.click(
      screen.getByRole('button', { name: 'Remove scope read:tap' })
    );

    expect(onScopesChange).toHaveBeenCalledExactlyOnceWith(['exec:notebook']);
  });

  it('moves focus to the Scopes button after a badge is removed', async () => {
    renderFilters({ filters: { scopes: ['read:tap'] } });

    await userEvent.click(
      screen.getByRole('button', { name: 'Remove scope read:tap' })
    );

    expect(scopesTrigger()).toHaveFocus();
  });

  it('shows a selected scope that is not configured as a removable badge', async () => {
    const { onScopesChange } = renderFilters({
      filters: { scopes: ['some:unlisted'] },
    });

    expect(
      within(selectedScopes() as HTMLElement).getByText('some:unlisted')
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'Remove scope some:unlisted' })
    );
    expect(onScopesChange).toHaveBeenCalledExactlyOnceWith([]);
  });

  it('keeps an unlisted selected scope when a configured one is ticked', async () => {
    const { onScopesChange } = renderFilters({
      filters: { scopes: ['some:unlisted'] },
    });

    await userEvent.click(scopesTrigger());
    expect(
      within(scopePicker()).queryByRole('checkbox', { name: 'some:unlisted' })
    ).not.toBeInTheDocument();
    await userEvent.click(scopeItem('read:tap'));

    expect(onScopesChange).toHaveBeenCalledExactlyOnceWith([
      'some:unlisted',
      'read:tap',
    ]);
  });

  it('says so when there are no scopes to choose from', async () => {
    renderFilters({ availableScopes: [] });

    await userEvent.click(scopesTrigger());

    expect(within(scopePicker()).queryByRole('checkbox')).toBeNull();
    expect(
      within(scopePicker()).getByText(/no scopes to choose from/i)
    ).toBeInTheDocument();
  });

  it('clears the scopes with the other filters from "Clear filters"', async () => {
    const { onClearFilters, onScopesChange } = renderFilters({
      filters: { usernamePrefix: 'bot-mo', scopes: ['read:tap'] },
    });

    await userEvent.click(
      screen.getByRole('button', { name: /clear filters/i })
    );

    expect(onClearFilters).toHaveBeenCalledTimes(1);
    expect(onScopesChange).not.toHaveBeenCalled();
  });
});

/**
 * The URL, and so `filters`, only follows a reported scope selection after the
 * navigation's server round trip. These tests hold `filters` back (or move it
 * by hand) to check that ticks made meanwhile build on each other.
 */
describe('ServiceTokenFilters scopes ahead of the URL', () => {
  /** Close the open picker, which hides the rest of the page meanwhile. */
  async function closePicker() {
    await userEvent.keyboard('{Escape}');
  }

  /** The text of each selected-scope badge, in order. */
  function badgeScopes(): (string | null)[] {
    const list = selectedScopes();
    return list
      ? within(list)
          .getAllByRole('listitem')
          .map((item) => item.textContent)
      : [];
  }

  it('builds a second tick on the first before the URL catches up', async () => {
    const { onScopesChange } = renderFilters();

    await userEvent.click(scopesTrigger());
    await userEvent.click(scopeItem('read:tap'));
    await userEvent.click(scopeItem('exec:notebook'));

    expect(onScopesChange).toHaveBeenCalledTimes(2);
    expect(onScopesChange).toHaveBeenNthCalledWith(1, ['read:tap']);
    expect(onScopesChange).toHaveBeenNthCalledWith(2, [
      'read:tap',
      'exec:notebook',
    ]);
  });

  it('shows a tick at once, before the URL catches up', async () => {
    renderFilters();

    await userEvent.click(scopesTrigger());
    await userEvent.click(scopeItem('read:tap'));

    expect(scopeItem('read:tap')).toHaveAttribute('aria-checked', 'true');
    await closePicker();
    expect(badgeScopes()).toEqual(['read:tap']);
  });

  it('keeps a later tick when the URL catches up to an earlier one', async () => {
    const rendered = renderFilters();

    await userEvent.click(scopesTrigger());
    await userEvent.click(scopeItem('read:tap'));
    await userEvent.click(scopeItem('exec:notebook'));
    setUrlFilters(rendered, { scopes: ['read:tap'] });

    expect(scopeItem('read:tap')).toHaveAttribute('aria-checked', 'true');
    expect(scopeItem('exec:notebook')).toHaveAttribute('aria-checked', 'true');
    await userEvent.click(scopeItem('admin:token'));
    expect(rendered.onScopesChange).toHaveBeenLastCalledWith([
      'read:tap',
      'exec:notebook',
      'admin:token',
    ]);
  });

  it('builds an untick on the ticks ahead of the URL', async () => {
    const { onScopesChange } = renderFilters();

    await userEvent.click(scopesTrigger());
    await userEvent.click(scopeItem('read:tap'));
    await userEvent.click(scopeItem('exec:notebook'));
    await userEvent.click(scopeItem('read:tap'));

    expect(onScopesChange).toHaveBeenLastCalledWith(['exec:notebook']);
    expect(scopeItem('read:tap')).toHaveAttribute('aria-checked', 'false');
  });

  it('builds a badge removal on the ticks ahead of the URL', async () => {
    const { onScopesChange } = renderFilters();

    await userEvent.click(scopesTrigger());
    await userEvent.click(scopeItem('read:tap'));
    await userEvent.click(scopeItem('exec:notebook'));
    await closePicker();
    await userEvent.click(
      screen.getByRole('button', { name: 'Remove scope read:tap' })
    );

    expect(onScopesChange).toHaveBeenLastCalledWith(['exec:notebook']);
    expect(badgeScopes()).toEqual(['exec:notebook']);
  });

  it('follows a change from outside the picker, dropping the ticks ahead of the URL', async () => {
    const rendered = renderFilters({ filters: { scopes: ['read:tap'] } });

    await userEvent.click(scopesTrigger());
    await userEvent.click(scopeItem('exec:notebook'));
    // "Clear filters", or Back to an entry without scopes.
    setUrlFilters(rendered, {});

    expect(scopeItem('read:tap')).toHaveAttribute('aria-checked', 'false');
    expect(scopeItem('exec:notebook')).toHaveAttribute('aria-checked', 'false');
    await closePicker();
    expect(selectedScopes()).not.toBeInTheDocument();
  });

  it('drops a tick ahead of the URL from "Clear filters"', async () => {
    const rendered = renderFilters({ filters: { usernamePrefix: 'bot-mo' } });

    await userEvent.click(scopesTrigger());
    await userEvent.click(scopeItem('read:tap'));
    await closePicker();
    await userEvent.click(
      screen.getByRole('button', { name: /clear filters/i })
    );

    expect(rendered.onClearFilters).toHaveBeenCalledTimes(1);
    expect(selectedScopes()).not.toBeInTheDocument();
    await userEvent.click(scopesTrigger());
    expect(scopeItem('read:tap')).toHaveAttribute('aria-checked', 'false');

    // The tick's navigation is dropped for the clear's, so the URL's scopes
    // never change; nothing is left showing once the clear lands.
    setUrlFilters(rendered, {});
    expect(scopeItem('read:tap')).toHaveAttribute('aria-checked', 'false');
    await closePicker();
    expect(selectedScopes()).not.toBeInTheDocument();
  });

  it('drops the URL scopes from the badges as soon as "Clear filters" is pressed', async () => {
    const rendered = renderFilters({ filters: { scopes: ['read:tap'] } });

    await userEvent.click(
      screen.getByRole('button', { name: /clear filters/i })
    );

    expect(selectedScopes()).not.toBeInTheDocument();
    expect(rendered.onScopesChange).not.toHaveBeenCalled();

    // The URL catching up to the clear leaves nothing selected.
    setUrlFilters(rendered, {});
    expect(selectedScopes()).not.toBeInTheDocument();
  });

  it('builds the next tick on the selection "Clear filters" emptied', async () => {
    const { onScopesChange } = renderFilters({
      filters: { scopes: ['read:tap'] },
    });

    await userEvent.click(
      screen.getByRole('button', { name: /clear filters/i })
    );
    await userEvent.click(scopesTrigger());
    await userEvent.click(scopeItem('exec:notebook'));

    expect(onScopesChange).toHaveBeenCalledExactlyOnceWith(['exec:notebook']);
  });

  it('follows Back to the scopes "Clear filters" removed', async () => {
    const rendered = renderFilters({ filters: { scopes: ['read:tap'] } });

    await userEvent.click(
      screen.getByRole('button', { name: /clear filters/i })
    );
    setUrlFilters(rendered, {});
    setUrlFilters(rendered, { scopes: ['read:tap'] });

    expect(badgeScopes()).toEqual(['read:tap']);
  });

  it('follows a later URL change once the ticks return to the URL in place', async () => {
    const rendered = renderFilters({ filters: { scopes: ['read:tap'] } });

    // Ticked and unticked again before the URL moved: Next.js drops the first
    // navigation for the second, which leaves the URL as it was.
    await userEvent.click(scopesTrigger());
    await userEvent.click(scopeItem('exec:notebook'));
    await userEvent.click(scopeItem('exec:notebook'));
    // So this is a change from outside, such as Back to an earlier entry.
    setUrlFilters(rendered, { scopes: ['read:tap', 'exec:notebook'] });

    expect(scopeItem('exec:notebook')).toHaveAttribute('aria-checked', 'true');
  });
});
