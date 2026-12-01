import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import ServiceTokenFilters from './ServiceTokenFilters';

const meta: Meta<typeof ServiceTokenFilters> = {
  title: 'Components/ServiceTokenFilters',
  component: ServiceTokenFilters,
  parameters: {
    layout: 'padded',
  },
  args: {
    filters: {},
    onBotUserChange: fn(),
    onClearFilters: fn(),
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

/** The bot-user text box and its "Exact match" checkbox. */
function botUserControls(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  return {
    canvas,
    box: canvas.getByRole('textbox', { name: 'Bot user' }),
    exactMatch: canvas.getByRole('checkbox', { name: 'Exact match' }),
  };
}

/**
 * No filter: an empty "Bot user" box that matches by prefix. Typing applies
 * nothing; Enter applies the box as a username prefix.
 */
export const Default: Story = {
  play: async ({ args, canvasElement }) => {
    const { canvas, box, exactMatch } = botUserControls(canvasElement);

    await expect(box).toHaveValue('');
    await expect(exactMatch).not.toBeChecked();
    await expect(
      canvas.getByRole('button', { name: /clear filters/i })
    ).toBeInTheDocument();

    await userEvent.type(box, 'bot-mo');
    await expect(args.onBotUserChange).not.toHaveBeenCalled();

    await userEvent.type(box, '{Enter}');
    await expect(args.onBotUserChange).toHaveBeenCalledExactlyOnceWith(
      'bot-mo',
      false
    );
  },
};

/** A prefix filter from the URL (`?username_prefix=bot-mo`). */
export const PrefixFilter: Story = {
  name: 'Prefix filter',
  args: {
    filters: { usernamePrefix: 'bot-mo' },
  },
  play: async ({ canvasElement }) => {
    const { box, exactMatch } = botUserControls(canvasElement);

    await expect(box).toHaveValue('bot-mo');
    await expect(exactMatch).not.toBeChecked();
  },
};

/** An exact filter from the URL (`?username=bot-mobu`). */
export const ExactFilter: Story = {
  name: 'Exact filter',
  args: {
    filters: { username: 'bot-mobu' },
  },
  play: async ({ canvasElement }) => {
    const { box, exactMatch } = botUserControls(canvasElement);

    await expect(box).toHaveValue('bot-mobu');
    await expect(exactMatch).toBeChecked();
  },
};

/**
 * Ticking "Exact match" re-applies the box as an exact username, so
 * `bot-mobu` no longer matches `bot-mobu-tap`.
 */
export const ToggleExactMatch: Story = {
  name: 'Toggle exact match',
  args: {
    filters: { usernamePrefix: 'bot-mobu' },
  },
  play: async ({ args, canvasElement }) => {
    const { exactMatch } = botUserControls(canvasElement);

    await userEvent.click(exactMatch);
    await expect(args.onBotUserChange).toHaveBeenCalledExactlyOnceWith(
      'bot-mobu',
      true
    );
  },
};

/** An invalid entry shows an inline error and applies nothing. */
export const InvalidEntry: Story = {
  name: 'Invalid entry',
  play: async ({ args, canvasElement }) => {
    const { canvas, box } = botUserControls(canvasElement);

    await userEvent.type(box, 'Bot_X{Enter}');

    await expect(
      canvas.getByText(/lowercase letters, digits, and hyphens/)
    ).toBeInTheDocument();
    await expect(box).toHaveAttribute('aria-invalid', 'true');
    await expect(args.onBotUserChange).not.toHaveBeenCalled();
  },
};

/** An invalid filter from a hand-edited URL is shown with its error. */
export const InvalidFromUrl: Story = {
  name: 'Invalid filter from the URL',
  args: {
    filters: { username: 'mobu' },
  },
  play: async ({ canvasElement }) => {
    const { canvas, box, exactMatch } = botUserControls(canvasElement);

    await expect(box).toHaveValue('mobu');
    await expect(exactMatch).toBeChecked();
    await expect(
      canvas.getByText(/must start with "bot-"/)
    ).toBeInTheDocument();
    await expect(box).toHaveAccessibleDescription(/must start with "bot-"/);
  },
};

/** Submitting an empty box removes the filter. */
export const SubmitEmpty: Story = {
  name: 'Submit an empty box',
  args: {
    filters: { usernamePrefix: 'bot-mo' },
  },
  play: async ({ args, canvasElement }) => {
    const { box } = botUserControls(canvasElement);

    await userEvent.clear(box);
    await userEvent.type(box, '{Enter}');
    await expect(args.onBotUserChange).toHaveBeenCalledExactlyOnceWith(
      '',
      false
    );
  },
};

/** "Clear filters" removes every filter and empties the box. */
export const ClearFilters: Story = {
  name: 'Clear filters',
  args: {
    filters: { username: 'bot-mobu' },
  },
  play: async ({ args, canvasElement }) => {
    const { canvas, box, exactMatch } = botUserControls(canvasElement);

    await userEvent.click(
      canvas.getByRole('button', { name: /clear filters/i })
    );
    await expect(args.onClearFilters).toHaveBeenCalledTimes(1);
    await expect(box).toHaveValue('');
    await expect(exactMatch).not.toBeChecked();
  },
};

/**
 * The filter bar under the dark toolbar theme, with an inline error showing,
 * so the adaptive `--rsd-component-*` tokens can be checked in dark mode.
 */
export const Dark: Story = {
  // Pins the theme global to dark, which in docs mode would flip the shared
  // <html data-theme> for every story on the page; keep it out of autodocs.
  tags: ['!autodocs'],
  globals: {
    theme: 'dark',
  },
  args: {
    filters: { usernamePrefix: 'Bot_X' },
  },
  play: async ({ canvasElement }) => {
    const { canvas, box } = botUserControls(canvasElement);

    await expect(box).toHaveValue('Bot_X');
    await expect(
      canvas.getByText(/lowercase letters, digits, and hyphens/)
    ).toBeInTheDocument();
  },
};
