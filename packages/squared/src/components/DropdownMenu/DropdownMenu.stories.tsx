import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Button } from '../Button';
import { DropdownMenu } from './DropdownMenu';

const meta: Meta<typeof DropdownMenu> = {
  title: 'Components/DropdownMenu',
  component: DropdownMenu,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          '`DropdownMenu` presents a list of actions in a popover anchored to ' +
          'a trigger button. Reach for it for action menus — bulk actions on ' +
          'a selection, per-row "…" overflow menus, or any compact set of ' +
          'commands that would otherwise crowd a toolbar. It is built on ' +
          'Radix UI primitives, so keyboard navigation, focus management, ' +
          'typeahead, and ARIA menu roles work out of the box.\n\n' +
          'It is **not** a form control: items fire actions via `onSelect` ' +
          'rather than binding a value. When the user needs to pick a value ' +
          'from a list, use `Select` instead.\n\n' +
          '**Anatomy** — compose these subcomponents:\n\n' +
          '- `DropdownMenu` (root) — owns the open state. Uncontrolled by ' +
          'default; pass `open` + `onOpenChange` to control it, or ' +
          '`defaultOpen` to set the initial state. `modal` (default `true`) ' +
          'traps focus and blocks outside interaction while the menu is ' +
          'open.\n' +
          '- `DropdownMenu.Trigger` — the button that opens the menu. ' +
          'Renders a styled button with a chevron affordance by default; set ' +
          '`showChevron={false}` to hide it, or `asChild` to use your own ' +
          'element (for example a squared `Button`) as the trigger.\n' +
          '- `DropdownMenu.Content` — the popover, rendered in a portal so it ' +
          'escapes overflow clipping. Tune placement with `align` (`start` ' +
          'by default) and `sideOffset` (`6` by default).\n' +
          '- `DropdownMenu.Item` — a selectable action. Use `onSelect` for ' +
          'its handler and `disabled` to make it inert.\n' +
          '- `DropdownMenu.CheckboxItem` — a checkable item for multi-pick ' +
          'checklists, such as filtering by several values. Control it with ' +
          '`checked` + `onCheckedChange`; it shows a check mark when checked ' +
          'and, unlike `Item`, leaves the menu open when toggled so several ' +
          'items can be picked in one visit.\n' +
          '- `DropdownMenu.Label` and `DropdownMenu.Separator` — ' +
          'non-interactive helpers for titling and visually grouping items.' +
          '\n\nThe stories below demonstrate the common variants.',
      },
    },
  },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof meta>;

// The default trigger renders a styled button with a chevron affordance and
// opens a simple list of actions.
export const Default: Story = {
  render: () => (
    <DropdownMenu>
      <DropdownMenu.Trigger>Actions</DropdownMenu.Trigger>
      <DropdownMenu.Content>
        <DropdownMenu.Item>Mark read</DropdownMenu.Item>
        <DropdownMenu.Item>Mark all read</DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('button', { name: 'Actions' });

    expect(trigger).toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    // Menu content is portaled, so search the whole document.
    await waitFor(() => {
      expect(
        within(document.body).getByRole('menuitem', { name: 'Mark read' })
      ).toBeInTheDocument();
    });
    expect(
      within(document.body).getByRole('menuitem', { name: 'Mark all read' })
    ).toBeInTheDocument();

    // A menu that fits shows every item at once, with no scrollbar.
    const menu = within(document.body).getByRole('menu');
    expect(menu.scrollHeight).toBeLessThanOrEqual(menu.clientHeight);
  },
};

// `DropdownMenu.Label` and `DropdownMenu.Separator` add a non-interactive
// heading and a divider — useful for captioning a selection toolbar.
export const WithLabelAndSeparator: Story = {
  render: () => (
    <DropdownMenu>
      <DropdownMenu.Trigger>Bulk actions</DropdownMenu.Trigger>
      <DropdownMenu.Content>
        <DropdownMenu.Label>2 selected</DropdownMenu.Label>
        <DropdownMenu.Separator />
        <DropdownMenu.Item>Mark read</DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Bulk actions' }));

    await waitFor(() => {
      expect(within(document.body).getByText('2 selected')).toBeInTheDocument();
    });
    expect(within(document.body).getByRole('separator')).toBeInTheDocument();
  },
};

// Each `DropdownMenu.Item` fires its `onSelect` handler when chosen, and the
// menu closes automatically afterward.
export const ItemSelection: Story = {
  render: () => {
    const [lastAction, setLastAction] = useState<string>('none');

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <DropdownMenu>
          <DropdownMenu.Trigger>Actions</DropdownMenu.Trigger>
          <DropdownMenu.Content>
            <DropdownMenu.Item onSelect={() => setLastAction('Marked read')}>
              Mark read
            </DropdownMenu.Item>
            <DropdownMenu.Item
              onSelect={() => setLastAction('Marked all read')}
            >
              Mark all read
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu>
        <div>Last action: {lastAction}</div>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('button', { name: 'Actions' });

    expect(canvas.getByText('Last action: none')).toBeInTheDocument();

    await userEvent.click(trigger);
    const item = await waitFor(() =>
      within(document.body).getByRole('menuitem', { name: 'Mark read' })
    );
    await userEvent.click(item);

    await waitFor(() => {
      expect(canvas.getByText('Last action: Marked read')).toBeInTheDocument();
    });
    // The menu closes after a selection.
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  },
};

// Keyboard interaction: open and select with the keyboard
export const KeyboardInteraction: Story = {
  render: () => {
    const [lastAction, setLastAction] = useState<string>('none');

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <DropdownMenu>
          <DropdownMenu.Trigger>Actions</DropdownMenu.Trigger>
          <DropdownMenu.Content>
            <DropdownMenu.Item onSelect={() => setLastAction('Marked read')}>
              Mark read
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu>
        <div>Last action: {lastAction}</div>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('button', { name: 'Actions' });

    trigger.focus();
    await userEvent.keyboard('{Enter}');
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    await userEvent.keyboard('{ArrowDown}');
    await userEvent.keyboard('{Enter}');

    await waitFor(() => {
      expect(canvas.getByText('Last action: Marked read')).toBeInTheDocument();
    });
  },
};

// `DropdownMenu.CheckboxItem` turns the menu into a multi-pick checklist. Each
// item is controlled with `checked` + `onCheckedChange`, shows a check mark
// when checked, and leaves the menu open when toggled, so several items can be
// picked in one visit. Labels stay aligned whether or not an item is checked.
const scopeOptions = ['admin:token', 'exec:notebook', 'read:tap', 'user:token'];

export const CheckboxItems: Story = {
  render: () => {
    const [selected, setSelected] = useState<string[]>(['read:tap']);

    const toggle = (scope: string, checked: boolean) => {
      setSelected((current) =>
        checked
          ? [...current, scope].sort()
          : current.filter((item) => item !== scope)
      );
    };

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <DropdownMenu>
          <DropdownMenu.Trigger>Scopes</DropdownMenu.Trigger>
          <DropdownMenu.Content>
            <DropdownMenu.Label>Filter by scope</DropdownMenu.Label>
            {scopeOptions.map((scope) => (
              <DropdownMenu.CheckboxItem
                key={scope}
                checked={selected.includes(scope)}
                onCheckedChange={(checked) => toggle(scope, checked)}
              >
                {scope}
              </DropdownMenu.CheckboxItem>
            ))}
          </DropdownMenu.Content>
        </DropdownMenu>
        <div>
          Selected: {selected.length > 0 ? selected.join(', ') : 'none'}
        </div>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(document.body);
    const trigger = canvas.getByRole('button', { name: 'Scopes' });

    await userEvent.click(trigger);
    const readTap = await waitFor(() =>
      body.getByRole('menuitemcheckbox', { name: 'read:tap' })
    );
    const adminToken = body.getByRole('menuitemcheckbox', {
      name: 'admin:token',
    });
    const execNotebook = body.getByRole('menuitemcheckbox', {
      name: 'exec:notebook',
    });

    // The preselected item is checked and shows its check mark; the others
    // are unchecked without one.
    expect(readTap).toHaveAttribute('aria-checked', 'true');
    expect(readTap.querySelector('svg')).toBeInTheDocument();
    expect(adminToken).toHaveAttribute('aria-checked', 'false');
    expect(adminToken.querySelector('svg')).not.toBeInTheDocument();

    // Labels line up whether or not their item is checked.
    const labelLeft = (item: HTMLElement) => {
      const range = document.createRange();
      range.selectNodeContents(item.lastChild as Node);
      return range.getBoundingClientRect().left;
    };
    expect(labelLeft(readTap)).toBeCloseTo(labelLeft(adminToken), 0);

    // Toggle several items with the pointer; the menu stays open throughout.
    await userEvent.click(adminToken);
    await waitFor(() =>
      expect(adminToken).toHaveAttribute('aria-checked', 'true')
    );
    await userEvent.click(execNotebook);
    await waitFor(() =>
      expect(execNotebook).toHaveAttribute('aria-checked', 'true')
    );
    await userEvent.click(readTap);
    await waitFor(() =>
      expect(readTap).toHaveAttribute('aria-checked', 'false')
    );
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(
      canvas.getByText('Selected: admin:token, exec:notebook')
    ).toBeInTheDocument();

    // Space toggles the focused item, again without closing the menu.
    execNotebook.focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(readTap).toHaveFocus();
    await userEvent.keyboard(' ');
    await waitFor(() =>
      expect(readTap).toHaveAttribute('aria-checked', 'true')
    );
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(
      canvas.getByText('Selected: admin:token, exec:notebook, read:tap')
    ).toBeInTheDocument();
  },
};

// The 18 scopes Phalanx's Gafaelfawr configures, as listed by the service
// token "Scopes" filter: a menu about 650px tall.
const knownScopes = [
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

// A short laptop screen, where a menu of every known scope is taller than the
// space above or below a trigger in the middle of the page.
const shortLaptopViewport = {
  options: {
    shortLaptop: {
      name: 'Short laptop (1280×700)',
      styles: { width: '1280px', height: '700px' },
      type: 'desktop',
    },
  },
};

const ManyItemsMenu = () => {
  const [selected, setSelected] = useState<string[]>(['read:tap']);

  const toggle = (scope: string, checked: boolean) => {
    setSelected((current) =>
      checked
        ? [...current, scope].sort()
        : current.filter((item) => item !== scope)
    );
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        gap: '1rem',
      }}
    >
      <DropdownMenu>
        <DropdownMenu.Trigger>Scopes</DropdownMenu.Trigger>
        <DropdownMenu.Content>
          <DropdownMenu.Label>Filter by scope</DropdownMenu.Label>
          {knownScopes.map((scope) => (
            <DropdownMenu.CheckboxItem
              key={scope}
              checked={selected.includes(scope)}
              onCheckedChange={(checked) => toggle(scope, checked)}
            >
              {scope}
            </DropdownMenu.CheckboxItem>
          ))}
          <DropdownMenu.Separator />
          <DropdownMenu.Item onSelect={() => setSelected([...knownScopes])}>
            Select all
          </DropdownMenu.Item>
          <DropdownMenu.Item onSelect={() => setSelected([])}>
            Clear selection
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu>
      <div>Selected: {selected.length > 0 ? selected.join(', ') : 'none'}</div>
    </div>
  );
};

// Asserts that an item shows in full inside the menu's visible area.
const expectItemInView = (item: HTMLElement, menu: HTMLElement) => {
  const itemRect = item.getBoundingClientRect();
  const menuRect = menu.getBoundingClientRect();
  expect(itemRect.top).toBeGreaterThanOrEqual(menuRect.top);
  expect(itemRect.bottom).toBeLessThanOrEqual(menuRect.bottom);
};

// A menu with more items than fit on screen opens no taller than the space
// beside its trigger and scrolls its items, so the mouse wheel or the
// scrollbar reaches every item. This story renders on a short laptop screen,
// where all 18 known scopes and two actions don't fit.
export const ManyItems: Story = {
  tags: ['!autodocs'],
  parameters: {
    viewport: shortLaptopViewport,
  },
  globals: {
    viewport: { value: 'shortLaptop', isRotated: false },
  },
  render: () => <ManyItemsMenu />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(document.body);
    const trigger = canvas.getByRole('button', { name: 'Scopes' });

    await userEvent.click(trigger);
    const menu = await waitFor(() => body.getByRole('menu'));
    const lastItem = body.getByRole('menuitem', { name: 'Clear selection' });

    // The menu stays inside the viewport and scrolls instead of growing past
    // it. Allow a pixel for rounding of the space Radix measures.
    await waitFor(() => {
      const menuRect = menu.getBoundingClientRect();
      expect(menuRect.top).toBeGreaterThanOrEqual(0);
      expect(menuRect.bottom).toBeLessThanOrEqual(window.innerHeight + 1);
    });
    expect(menu.scrollHeight).toBeGreaterThan(menu.clientHeight);
    expect(lastItem.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      menu.getBoundingClientRect().bottom
    );

    // Scrolling to the end of the menu brings the last item into view, where
    // the pointer can choose it.
    menu.scrollTop = menu.scrollHeight;
    await waitFor(() => expectItemInView(lastItem, menu));
    await userEvent.click(lastItem);

    await waitFor(() => {
      expect(canvas.getByText('Selected: none')).toBeInTheDocument();
    });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  },
};

// The arrow keys move through a menu that scrolls, bringing each highlighted
// item into view: down to the last item and back up to the first.
export const ManyItemsKeyboard: Story = {
  tags: ['!autodocs'],
  parameters: {
    viewport: shortLaptopViewport,
  },
  globals: {
    viewport: { value: 'shortLaptop', isRotated: false },
  },
  render: () => <ManyItemsMenu />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(document.body);
    const trigger = canvas.getByRole('button', { name: 'Scopes' });

    // Opening the menu from the keyboard highlights its first item.
    trigger.focus();
    await userEvent.keyboard('{Enter}');
    const menu = await waitFor(() => body.getByRole('menu'));
    const items = Array.from(
      menu.querySelectorAll<HTMLElement>(
        '[role="menuitem"], [role="menuitemcheckbox"]'
      )
    );
    expect(items).toHaveLength(knownScopes.length + 2);
    await waitFor(() => expect(items[0]).toHaveFocus());

    for (const item of items.slice(1)) {
      await userEvent.keyboard('{ArrowDown}');
      expect(item).toHaveFocus();
      expectItemInView(item, menu);
    }
    expect(menu.scrollTop).toBeGreaterThan(0);

    for (const item of items.slice(0, -1).reverse()) {
      await userEvent.keyboard('{ArrowUp}');
      expect(item).toHaveFocus();
      expectItemInView(item, menu);
    }
  },
};

// A `disabled` item is skipped by pointer and keyboard navigation and cannot
// be selected.
export const DisabledItem: Story = {
  render: () => (
    <DropdownMenu>
      <DropdownMenu.Trigger>Actions</DropdownMenu.Trigger>
      <DropdownMenu.Content>
        <DropdownMenu.Item>Mark read</DropdownMenu.Item>
        <DropdownMenu.Item disabled>Delete (coming soon)</DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Actions' }));

    const disabledItem = await waitFor(() =>
      within(document.body).getByRole('menuitem', {
        name: 'Delete (coming soon)',
      })
    );
    expect(disabledItem).toHaveAttribute('data-disabled');
  },
};

// `asChild` lets you supply your own trigger element — here a squared
// `Button` — instead of the default styled button. The chevron is omitted so
// the trigger's own styling is preserved.
export const CustomTrigger: Story = {
  render: () => (
    <DropdownMenu>
      <DropdownMenu.Trigger asChild>
        <Button size="sm">Actions</Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content>
        <DropdownMenu.Item>Mark read</DropdownMenu.Item>
        <DropdownMenu.Item>Mark all read</DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('button', { name: 'Actions' });

    expect(trigger).toHaveAttribute('aria-haspopup', 'menu');

    await userEvent.click(trigger);
    await waitFor(() => {
      expect(
        within(document.body).getByRole('menuitem', { name: 'Mark read' })
      ).toBeInTheDocument();
    });
  },
};

// The menu under the dark toolbar theme, so the migration of the trigger
// chevron `.triggerIcon` and the group `.label` off the fixed
// `--rsd-color-gray-500` scale token onto the adaptive
// `--rsd-component-text-secondary-color` token is visually verifiable in dark
// mode and can't silently rot — the chevron and label previously rendered
// near-invisible gray-500 on the dark background. Pins the
// `withThemeByDataAttribute` global to `dark` so the toolbar renders the story
// with `data-theme="dark"` (toggle the toolbar theme to compare against the
// light stories above). Opens the menu so the muted group label is visible.
export const Dark: Story = {
  // Pins the theme global to dark, which in docs mode would flip the shared
  // <html data-theme> for every story on the page; keep it out of autodocs.
  tags: ['!autodocs'],
  globals: {
    theme: 'dark',
  },
  render: () => (
    <DropdownMenu>
      <DropdownMenu.Trigger>Bulk actions</DropdownMenu.Trigger>
      <DropdownMenu.Content>
        <DropdownMenu.Label>2 selected</DropdownMenu.Label>
        <DropdownMenu.Separator />
        <DropdownMenu.Item>Mark read</DropdownMenu.Item>
        <DropdownMenu.Item>Mark all read</DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Bulk actions' }));

    // The muted group label renders (it maps to an adaptive, legible token in
    // both themes rather than the old near-invisible fixed gray-500).
    await waitFor(() => {
      expect(within(document.body).getByText('2 selected')).toBeInTheDocument();
    });
  },
};

// The colors of a highlighted item, as `getComputedStyle` reports them. Light
// theme tints the item with `--rsd-color-primary-50` under
// `--rsd-color-primary-900` text; dark theme gives it the adaptive
// `--rsd-component-surface-secondary-background-color` under
// `--rsd-component-text-color`, a dark surface with light text. On a
// highlighted checkbox item the check mark takes the item's text color.
type HighlightColors = { background: string; text: string };

const lightHighlight: HighlightColors = {
  background: 'rgb(251, 254, 254)',
  text: 'rgb(15, 18, 18)',
};

const darkHighlight: HighlightColors = {
  background: 'rgb(49, 53, 54)',
  text: 'rgb(220, 224, 227)',
};

const HighlightMenu = () => (
  <DropdownMenu>
    <DropdownMenu.Trigger>Scopes</DropdownMenu.Trigger>
    <DropdownMenu.Content>
      <DropdownMenu.Label>Filter by scope</DropdownMenu.Label>
      <DropdownMenu.CheckboxItem checked={false}>
        admin:token
      </DropdownMenu.CheckboxItem>
      <DropdownMenu.CheckboxItem checked>read:tap</DropdownMenu.CheckboxItem>
      <DropdownMenu.Separator />
      <DropdownMenu.Item>Clear selection</DropdownMenu.Item>
    </DropdownMenu.Content>
  </DropdownMenu>
);

// Waits for `item` to be highlighted, then for its colors to settle (the item
// transitions between states).
const expectHighlighted = async (
  item: HTMLElement,
  colors: HighlightColors
) => {
  await waitFor(() => expect(item).toHaveAttribute('data-highlighted'));
  await waitFor(() => {
    const style = getComputedStyle(item);
    expect(style.backgroundColor).toBe(colors.background);
    expect(style.color).toBe(colors.text);
  });
};

// Walks the keyboard highlight through an unchecked checkbox item, a checked
// one, and a plain item, checking each one's highlight colors.
const playHighlightedItems =
  (colors: HighlightColors): Story['play'] =>
  async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(document.body);

    // Opening the menu from the keyboard highlights its first item.
    canvas.getByRole('button', { name: 'Scopes' }).focus();
    await userEvent.keyboard('{Enter}');
    const adminToken = await waitFor(() =>
      body.getByRole('menuitemcheckbox', { name: 'admin:token' })
    );
    await expectHighlighted(adminToken, colors);

    // A highlighted checked item keeps its check mark visible: the mark takes
    // the item's text color rather than a fixed shade.
    await userEvent.keyboard('{ArrowDown}');
    const readTap = body.getByRole('menuitemcheckbox', { name: 'read:tap' });
    await expectHighlighted(readTap, colors);
    const checkMark = readTap.querySelector('svg');
    expect(checkMark).toBeInTheDocument();
    await waitFor(() => {
      expect(getComputedStyle(checkMark as SVGElement).color).toBe(colors.text);
    });

    await userEvent.keyboard('{ArrowDown}');
    await expectHighlighted(
      body.getByRole('menuitem', { name: 'Clear selection' }),
      colors
    );
  };

// A highlighted `Item` and `CheckboxItem` in light theme: a pale teal tint
// under near-black text.
export const HighlightedItems: Story = {
  tags: ['!autodocs'],
  render: () => <HighlightMenu />,
  play: playHighlightedItems(lightHighlight),
};

// A highlighted `Item` and `CheckboxItem` under the dark toolbar theme: a dark
// surface under light text, with the check mark of a highlighted checked item
// still visible. Pins the `withThemeByDataAttribute` global to `dark`.
export const HighlightedItemsDark: Story = {
  // Pins the theme global to dark, which in docs mode would flip the shared
  // <html data-theme> for every story on the page; keep it out of autodocs.
  tags: ['!autodocs'],
  globals: {
    theme: 'dark',
  },
  render: () => <HighlightMenu />,
  play: playHighlightedItems(darkHighlight),
};
