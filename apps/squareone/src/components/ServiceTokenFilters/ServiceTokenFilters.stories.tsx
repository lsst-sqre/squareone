import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { useState } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import ServiceTokenFilters, {
  type ServiceTokenFiltersProps,
} from './ServiceTokenFilters';

/** The scopes configured in Gafaelfawr, as its login info lists them. */
const configuredScopes = [
  'admin:token',
  'exec:notebook',
  'exec:portal',
  'read:image',
  'read:tap',
];

const meta: Meta<typeof ServiceTokenFilters> = {
  title: 'Components/ServiceTokenFilters',
  component: ServiceTokenFilters,
  parameters: {
    layout: 'padded',
  },
  args: {
    filters: {},
    availableScopes: configuredScopes,
    onBotUserChange: fn(),
    onScopesChange: fn(),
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
 * Holds the selected scopes the way the page's URL does, catching up to each
 * change at once, so the filter bar sees its changes come back through
 * `filters`. Each change is also reported to the story's `onScopesChange` spy.
 */
function ScopeFilterHarness(args: ServiceTokenFiltersProps) {
  const [scopes, setScopes] = useState(args.filters.scopes ?? []);
  return (
    <ServiceTokenFilters
      {...args}
      filters={{
        ...args.filters,
        scopes: scopes.length > 0 ? scopes : undefined,
      }}
      onScopesChange={(next) => {
        args.onScopesChange(next);
        setScopes(next);
      }}
    />
  );
}

/**
 * The "Scopes" button, and helpers for the picker it opens (a dialog portaled
 * to the body, named by its "Tokens holding all of" heading).
 */
function scopeControls(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  const body = within(canvasElement.ownerDocument.body);
  return {
    canvas,
    body,
    trigger: canvas.getByRole('button', { name: 'Scopes' }),
    /** Wait for the picker to open, and return it. */
    findPicker: () =>
      waitFor(() =>
        body.getByRole('dialog', { name: 'Tokens holding all of' })
      ),
    /** Wait for the picker to close. */
    pickerClosed: () =>
      waitFor(() => expect(body.queryByRole('dialog')).toBeNull()),
  };
}

/** The scopes the open picker lists, in order. */
function listedScopes(picker: HTMLElement): (string | null)[] {
  return within(picker)
    .queryAllByRole('listitem')
    .map((item) => item.textContent);
}

/**
 * The "Scopes" button opens a picker that lists the configured scopes as a
 * checklist under a "Filter scopes" box, which takes focus, and says a token
 * must hold all of the selected ones. Each tick applies at once and the picker
 * stays open, so several scopes can be picked in one visit. Escape closes it
 * and returns focus to "Scopes"; the selected scopes appear beneath the
 * controls as badges.
 */
export const PickScopes: Story = {
  name: 'Pick scopes',
  render: (args) => <ScopeFilterHarness {...args} />,
  play: async ({ args, canvasElement }) => {
    const { canvas, trigger, findPicker, pickerClosed } =
      scopeControls(canvasElement);

    await expect(
      canvas.queryByRole('list', { name: 'Selected scopes' })
    ).toBeNull();

    await userEvent.click(trigger);
    const picker = await findPicker();
    const filterBox = within(picker).getByRole('textbox', {
      name: 'Filter scopes',
    });
    await waitFor(() => expect(filterBox).toHaveFocus());
    // Present rather than visible: the picker fades in from transparent.
    await expect(
      within(picker).getByText(/holding all of/i)
    ).toBeInTheDocument();
    await expect(listedScopes(picker)).toEqual(configuredScopes);

    await userEvent.click(
      within(picker).getByRole('checkbox', { name: 'read:tap' })
    );
    await expect(args.onScopesChange).toHaveBeenLastCalledWith(['read:tap']);
    await userEvent.click(
      within(picker).getByRole('checkbox', { name: 'exec:notebook' })
    );
    await expect(args.onScopesChange).toHaveBeenLastCalledWith([
      'read:tap',
      'exec:notebook',
    ]);

    // Both are ticked and the picker is still open.
    await expect(
      within(picker).getByRole('checkbox', { name: 'read:tap' })
    ).toBeChecked();
    await expect(
      within(picker).getByRole('checkbox', { name: 'exec:notebook' })
    ).toBeChecked();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');

    // Escape closes the picker and returns focus to "Scopes"; the picks are
    // shown as badges.
    await userEvent.keyboard('{Escape}');
    await pickerClosed();
    await expect(trigger).toHaveFocus();
    const badges = canvas.getByRole('list', { name: 'Selected scopes' });
    await expect(
      within(badges)
        .getAllByRole('listitem')
        .map((item) => item.textContent)
    ).toEqual(['read:tap', 'exec:notebook']);
    await expect(canvas.getByText(/holding all of/i)).toBeVisible();
  },
};

/**
 * Typing in "Filter scopes" narrows the checklist to the scopes containing the
 * text, ignoring case, and says so when none does; the text itself applies
 * nothing. A selected scope the text hides (`read:tap` here, from the URL)
 * stays selected, so ticking another scope keeps it, and it keeps its badge.
 * The story ends with the picker open on a filtered list.
 */
export const FilterScopes: Story = {
  name: 'Filter scopes',
  args: {
    filters: { scopes: ['read:tap'] },
  },
  render: (args) => <ScopeFilterHarness {...args} />,
  play: async ({ args, canvasElement }) => {
    const { canvas, trigger, findPicker } = scopeControls(canvasElement);

    await userEvent.click(trigger);
    const picker = await findPicker();
    const filterBox = within(picker).getByRole('textbox', {
      name: 'Filter scopes',
    });
    await waitFor(() => expect(filterBox).toHaveFocus());

    await userEvent.keyboard('TAP');
    await expect(listedScopes(picker)).toEqual(['read:tap']);

    await userEvent.clear(filterBox);
    await userEvent.type(filterBox, 'nothing');
    await expect(listedScopes(picker)).toEqual([]);
    await expect(within(picker).getByText(/no scopes match/i)).toBeVisible();

    await userEvent.clear(filterBox);
    await expect(listedScopes(picker)).toEqual(configuredScopes);

    await userEvent.type(filterBox, 'exec');
    await expect(listedScopes(picker)).toEqual([
      'exec:notebook',
      'exec:portal',
    ]);
    await expect(args.onScopesChange).not.toHaveBeenCalled();

    await userEvent.click(
      within(picker).getByRole('checkbox', { name: 'exec:notebook' })
    );
    await expect(args.onScopesChange).toHaveBeenCalledExactlyOnceWith([
      'read:tap',
      'exec:notebook',
    ]);
    // The open picker hides the rest of the page from assistive technology.
    const badges = canvas.getByRole('list', {
      name: 'Selected scopes',
      hidden: true,
    });
    await expect(
      within(badges)
        .getAllByRole('listitem', { hidden: true })
        .map((item) => item.textContent)
    ).toEqual(['read:tap', 'exec:notebook']);
  },
};

/**
 * Scopes from the URL (`?scope=read:tap&scope=exec:notebook`) are ticked in
 * the picker and shown as badges. Removing a badge widens the filter again,
 * and unticking a scope in the picker does the same.
 */
export const RemoveScopes: Story = {
  name: 'Remove scopes',
  args: {
    filters: { scopes: ['read:tap', 'exec:notebook'] },
  },
  render: (args) => <ScopeFilterHarness {...args} />,
  play: async ({ args, canvasElement }) => {
    const { canvas, trigger, findPicker, pickerClosed } =
      scopeControls(canvasElement);

    await userEvent.click(
      canvas.getByRole('button', { name: 'Remove scope read:tap' })
    );
    await expect(args.onScopesChange).toHaveBeenLastCalledWith([
      'exec:notebook',
    ]);
    await expect(
      canvas.queryByRole('button', { name: 'Remove scope read:tap' })
    ).toBeNull();
    // Focus moves to the "Scopes" button rather than being lost with the
    // badge.
    await expect(trigger).toHaveFocus();

    await userEvent.click(trigger);
    const picker = await findPicker();
    const execNotebook = within(picker).getByRole('checkbox', {
      name: 'exec:notebook',
    });
    await expect(execNotebook).toBeChecked();
    await expect(
      within(picker).getByRole('checkbox', { name: 'read:tap' })
    ).not.toBeChecked();
    await userEvent.click(execNotebook);
    await expect(args.onScopesChange).toHaveBeenLastCalledWith([]);

    await userEvent.keyboard('{Escape}');
    await pickerClosed();
    await expect(
      canvas.queryByRole('list', { name: 'Selected scopes' })
    ).toBeNull();
  },
};

/**
 * A scope from the URL that Gafaelfawr is not configured with
 * (`?scope=some:unlisted`) is not in the picker, but still shows as a
 * removable badge.
 */
export const UnlistedScope: Story = {
  name: 'Unlisted scope from the URL',
  args: {
    filters: { scopes: ['some:unlisted'] },
  },
  play: async ({ args, canvasElement }) => {
    const { canvas, trigger, findPicker, pickerClosed } =
      scopeControls(canvasElement);

    const badges = canvas.getByRole('list', { name: 'Selected scopes' });
    await expect(within(badges).getByText('some:unlisted')).toBeVisible();

    await userEvent.click(trigger);
    const picker = await findPicker();
    await expect(
      within(picker).queryByRole('checkbox', { name: 'some:unlisted' })
    ).toBeNull();
    await userEvent.keyboard('{Escape}');
    await pickerClosed();

    await userEvent.click(
      canvas.getByRole('button', { name: 'Remove scope some:unlisted' })
    );
    await expect(args.onScopesChange).toHaveBeenCalledExactlyOnceWith([]);
  },
};

/**
 * "Clear filters" also clears the scopes, together with the bot user, and
 * removes their badges at once rather than once the URL follows.
 */
export const ClearScopes: Story = {
  name: 'Clear filters with scopes',
  args: {
    filters: { usernamePrefix: 'bot-mo', scopes: ['read:tap'] },
  },
  play: async ({ args, canvasElement }) => {
    const { canvas } = scopeControls(canvasElement);

    await userEvent.click(
      canvas.getByRole('button', { name: /clear filters/i })
    );
    await expect(args.onClearFilters).toHaveBeenCalledTimes(1);
    await expect(args.onScopesChange).not.toHaveBeenCalled();
    await expect(
      canvas.queryByRole('list', { name: /selected scopes/i })
    ).toBeNull();
  },
};

/** The vertical centre of `element`'s box, from the top of the viewport. */
function verticalCentre(element: HTMLElement): number {
  const { top, bottom } = element.getBoundingClientRect();
  return (top + bottom) / 2;
}

/**
 * On a desktop screen (1280×800) the controls without a label of their own,
 * "Scopes" and "Clear filters", sit on the "Bot user" input row, centred on the
 * text box as the "Filter" button is, rather than aligned to its bottom edge.
 */
export const DesktopLayout: Story = {
  name: 'Desktop layout',
  // Pins the viewport global, which in docs mode would resize every story on
  // the page; keep it out of autodocs.
  tags: ['!autodocs'],
  parameters: {
    viewport: {
      options: {
        desktop: {
          name: 'Desktop (1280×800)',
          styles: { width: '1280px', height: '800px' },
          type: 'desktop',
        },
      },
    },
  },
  globals: {
    viewport: { value: 'desktop', isRotated: false },
  },
  play: async ({ canvasElement }) => {
    const { canvas, box } = botUserControls(canvasElement);
    const buttons = [
      canvas.getByRole('button', { name: 'Filter' }),
      canvas.getByRole('button', { name: 'Scopes' }),
      canvas.getByRole('button', { name: /clear filters/i }),
    ];

    // Measured once the viewport global has been applied.
    await waitFor(() => {
      const boxCentre = verticalCentre(box);
      for (const button of buttons) {
        expect(Math.abs(verticalCentre(button) - boxCentre)).toBeLessThan(0.5);
      }
    });
  },
};

/** The 18 scopes Phalanx's Gafaelfawr configures. */
const phalanxScopes = [
  'admin:jupyterlab',
  'admin:notifications',
  'admin:oidc',
  'admin:token',
  'admin:userinfo',
  'exec:admin',
  'exec:internal-tools',
  'exec:notebook',
  'exec:portal',
  'exec:portal-admin',
  'read:image',
  'read:sasquatch',
  'read:tap',
  'user:token',
  'write:files',
  'write:notifications',
  'write:obsforge',
  'write:sasquatch',
];

/** Assert that `element` shows in full inside `container`'s visible area. */
function expectInView(element: HTMLElement, container: HTMLElement) {
  const elementRect = element.getBoundingClientRect();
  const containerRect = container.getBoundingClientRect();
  expect(elementRect.top).toBeGreaterThanOrEqual(containerRect.top);
  expect(elementRect.bottom).toBeLessThanOrEqual(containerRect.bottom);
}

/**
 * Every scope Phalanx configures, on a short laptop screen (1280×700). The
 * checklist scrolls on its own inside the picker, under the heading and the
 * "Filter scopes" box, which stay in view. The mouse wheel or scrollbar
 * reaches the last scope, and so does Tab from the text box, scrolling each
 * scope into view in turn; Space ticks the focused one. The story ends with
 * the picker open, scrolled to the end.
 */
export const ManyScopes: Story = {
  name: 'Many scopes',
  // Pins the viewport global, which in docs mode would resize every story on
  // the page; keep it out of autodocs.
  tags: ['!autodocs'],
  parameters: {
    viewport: {
      options: {
        shortLaptop: {
          name: 'Short laptop (1280×700)',
          styles: { width: '1280px', height: '700px' },
          type: 'desktop',
        },
      },
    },
  },
  globals: {
    viewport: { value: 'shortLaptop', isRotated: false },
  },
  args: {
    availableScopes: phalanxScopes,
  },
  render: (args) => <ScopeFilterHarness {...args} />,
  play: async ({ args, canvasElement }) => {
    const { trigger, findPicker } = scopeControls(canvasElement);

    await userEvent.click(trigger);
    const picker = await findPicker();
    const checklist = within(picker).getByRole('list');
    const filterBox = within(picker).getByRole('textbox', {
      name: 'Filter scopes',
    });
    const lastScope = within(picker).getByRole('checkbox', {
      name: 'write:sasquatch',
    });

    // The picker fits on screen and the checklist, not the picker as a whole,
    // scrolls, with the last scope out of view. Measure once Radix has placed
    // the picker and its open animation, which scales it, has ended.
    await waitFor(() => {
      expect(picker.getAnimations()).toHaveLength(0);
      const rect = picker.getBoundingClientRect();
      expect(rect.top).toBeGreaterThanOrEqual(0);
      expect(rect.bottom).toBeLessThanOrEqual(window.innerHeight + 1);
      expect(picker.scrollHeight).toBeLessThanOrEqual(picker.clientHeight);
      expect(checklist.scrollHeight).toBeGreaterThan(checklist.clientHeight);
      expect(lastScope.getBoundingClientRect().bottom).toBeGreaterThan(
        checklist.getBoundingClientRect().bottom
      );
    });

    // Scrolling the checklist to its end (standing in for the wheel or the
    // scrollbar) brings the last scope into view, where the pointer can tick
    // it, and leaves the text box in view.
    checklist.scrollTop = checklist.scrollHeight;
    await waitFor(() => expectInView(lastScope, checklist));
    expectInView(filterBox, picker);
    await userEvent.click(lastScope);
    await expect(args.onScopesChange).toHaveBeenLastCalledWith([
      'write:sasquatch',
    ]);
    await waitFor(() => expect(lastScope).toBeChecked());

    // From the text box, Tab moves through every scope in turn, scrolling it
    // into view, and Space toggles the focused one.
    checklist.scrollTop = 0;
    filterBox.focus();
    for (const checkbox of within(picker).getAllByRole('checkbox')) {
      await userEvent.tab();
      await expect(checkbox).toHaveFocus();
    }
    expectInView(lastScope, checklist);
    await userEvent.keyboard(' ');
    await expect(args.onScopesChange).toHaveBeenLastCalledWith([]);
    await waitFor(() => expect(lastScope).not.toBeChecked());
  },
};

/**
 * The filter bar under the dark toolbar theme, with an inline error and
 * selected scope badges showing, so the adaptive `--rsd-component-*` tokens can
 * be checked in dark mode.
 */
export const Dark: Story = {
  // Pins the theme global to dark, which in docs mode would flip the shared
  // <html data-theme> for every story on the page; keep it out of autodocs.
  tags: ['!autodocs'],
  globals: {
    theme: 'dark',
  },
  args: {
    filters: {
      usernamePrefix: 'Bot_X',
      scopes: ['read:tap', 'exec:notebook', 'admin:token'],
    },
  },
  play: async ({ canvasElement }) => {
    const { canvas, box } = botUserControls(canvasElement);

    await expect(box).toHaveValue('Bot_X');
    await expect(
      canvas.getByText(/lowercase letters, digits, and hyphens/)
    ).toBeInTheDocument();
    await expect(
      canvas.getByRole('list', { name: 'Selected scopes' })
    ).toBeVisible();
  },
};

/**
 * The "Scopes" picker open under the dark theme, with some scopes ticked, so
 * the surface, the text box, and the checklist's checkboxes can be checked in
 * dark mode.
 */
export const DarkScopePicker: Story = {
  name: 'Dark scope picker',
  tags: ['!autodocs'],
  globals: {
    theme: 'dark',
  },
  args: {
    filters: { scopes: ['read:tap', 'exec:notebook'] },
  },
  play: async ({ canvasElement }) => {
    const { trigger, findPicker } = scopeControls(canvasElement);

    await userEvent.click(trigger);
    const picker = await findPicker();
    await expect(
      within(picker).getByRole('checkbox', { name: 'read:tap' })
    ).toBeChecked();

    // The surface uses the dark page background and divider colours, as the
    // squared Popover's Dark story checks.
    await waitFor(() => {
      const style = getComputedStyle(picker);
      expect(style.backgroundColor).toBe('rgb(31, 33, 33)');
      expect(style.borderTopColor).toBe('rgb(49, 53, 54)');
    });
  },
};
