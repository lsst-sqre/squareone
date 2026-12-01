import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import ServiceTokenFilters, {
  type ServiceTokenFiltersProps,
} from './ServiceTokenFilters';

function renderFilters(overrides: Partial<ServiceTokenFiltersProps> = {}) {
  const props: ServiceTokenFiltersProps = {
    filters: {},
    onBotUserChange: vi.fn(),
    onClearFilters: vi.fn(),
    ...overrides,
  };
  const view = render(<ServiceTokenFilters {...props} />);
  return { ...props, ...view };
}

const botUserBox = () => screen.getByRole('textbox', { name: 'Bot user' });
const exactMatch = () => screen.getByRole('checkbox', { name: 'Exact match' });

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
    const { onClearFilters } = renderFilters({
      filters: { username: 'bot-mobu' },
    });

    await userEvent.click(
      screen.getByRole('button', { name: /clear filters/i })
    );

    expect(onClearFilters).toHaveBeenCalledTimes(1);
    expect(botUserBox()).toHaveValue('');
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
    const { rerender, onBotUserChange, onClearFilters } = renderFilters({
      filters: { usernamePrefix: 'bot-mo' },
    });

    rerender(
      <ServiceTokenFilters
        filters={{ username: 'bot-mobu' }}
        onBotUserChange={onBotUserChange}
        onClearFilters={onClearFilters}
      />
    );
    expect(botUserBox()).toHaveValue('bot-mobu');
    expect(exactMatch()).toBeChecked();

    rerender(
      <ServiceTokenFilters
        filters={{}}
        onBotUserChange={onBotUserChange}
        onClearFilters={onClearFilters}
      />
    );
    expect(botUserBox()).toHaveValue('');
    expect(exactMatch()).not.toBeChecked();
  });

  it('keeps an unsubmitted entry while the URL is unchanged', async () => {
    const { rerender, onBotUserChange, onClearFilters } = renderFilters({
      filters: { usernamePrefix: 'bot-mo' },
    });

    await userEvent.type(botUserBox(), 'bu');
    rerender(
      <ServiceTokenFilters
        filters={{ usernamePrefix: 'bot-mo' }}
        onBotUserChange={onBotUserChange}
        onClearFilters={onClearFilters}
      />
    );

    expect(botUserBox()).toHaveValue('bot-mobu');
  });
});
