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
