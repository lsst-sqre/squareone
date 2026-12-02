import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import DropdownMenu from './DropdownMenu';

describe('DropdownMenu', () => {
  describe('Basic rendering', () => {
    it('renders the trigger', () => {
      render(
        <DropdownMenu>
          <DropdownMenu.Trigger>Actions</DropdownMenu.Trigger>
          <DropdownMenu.Content>
            <DropdownMenu.Item>Mark read</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu>
      );

      const trigger = screen.getByRole('button', { name: 'Actions' });
      expect(trigger).toBeInTheDocument();
      expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });

    it('does not render the menu until opened', () => {
      render(
        <DropdownMenu>
          <DropdownMenu.Trigger>Actions</DropdownMenu.Trigger>
          <DropdownMenu.Content>
            <DropdownMenu.Item>Mark read</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu>
      );

      expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    });
  });

  describe('Opening and selecting', () => {
    it('opens the menu when the trigger is clicked', async () => {
      const user = userEvent.setup();

      render(
        <DropdownMenu>
          <DropdownMenu.Trigger>Actions</DropdownMenu.Trigger>
          <DropdownMenu.Content>
            <DropdownMenu.Item>Mark read</DropdownMenu.Item>
            <DropdownMenu.Item>Mark all read</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu>
      );

      const trigger = screen.getByRole('button', { name: 'Actions' });
      await user.click(trigger);

      expect(trigger).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByRole('menu')).toBeInTheDocument();
      expect(
        screen.getByRole('menuitem', { name: 'Mark read' })
      ).toBeInTheDocument();
      expect(
        screen.getByRole('menuitem', { name: 'Mark all read' })
      ).toBeInTheDocument();
    });

    it('fires the item handler and closes the menu on click', async () => {
      const user = userEvent.setup();
      const onSelect = vi.fn();

      render(
        <DropdownMenu>
          <DropdownMenu.Trigger>Actions</DropdownMenu.Trigger>
          <DropdownMenu.Content>
            <DropdownMenu.Item onSelect={onSelect}>Mark read</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu>
      );

      const trigger = screen.getByRole('button', { name: 'Actions' });
      await user.click(trigger);

      const item = screen.getByRole('menuitem', { name: 'Mark read' });
      await user.click(item);

      expect(onSelect).toHaveBeenCalledTimes(1);
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });
  });

  describe('Keyboard interaction', () => {
    it('opens with the Enter key', async () => {
      const user = userEvent.setup();

      render(
        <DropdownMenu>
          <DropdownMenu.Trigger>Actions</DropdownMenu.Trigger>
          <DropdownMenu.Content>
            <DropdownMenu.Item>Mark read</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu>
      );

      const trigger = screen.getByRole('button', { name: 'Actions' });
      trigger.focus();
      await user.keyboard('{Enter}');

      expect(trigger).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByRole('menu')).toBeInTheDocument();
    });

    it('selects a focused item with the Enter key', async () => {
      const user = userEvent.setup();
      const onSelect = vi.fn();

      render(
        <DropdownMenu>
          <DropdownMenu.Trigger>Actions</DropdownMenu.Trigger>
          <DropdownMenu.Content>
            <DropdownMenu.Item onSelect={onSelect}>Mark read</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu>
      );

      const trigger = screen.getByRole('button', { name: 'Actions' });
      await user.click(trigger);

      // Focus the first item, then activate it.
      await user.keyboard('{ArrowDown}');
      await user.keyboard('{Enter}');

      expect(onSelect).toHaveBeenCalledTimes(1);
    });

    it('closes with the Escape key', async () => {
      const user = userEvent.setup();

      render(
        <DropdownMenu>
          <DropdownMenu.Trigger>Actions</DropdownMenu.Trigger>
          <DropdownMenu.Content>
            <DropdownMenu.Item>Mark read</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu>
      );

      const trigger = screen.getByRole('button', { name: 'Actions' });
      await user.click(trigger);
      expect(trigger).toHaveAttribute('aria-expanded', 'true');

      await user.keyboard('{Escape}');
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });
  });

  describe('Label and separator', () => {
    it('renders a label and a separator', async () => {
      const user = userEvent.setup();

      render(
        <DropdownMenu>
          <DropdownMenu.Trigger>Actions</DropdownMenu.Trigger>
          <DropdownMenu.Content>
            <DropdownMenu.Label>Bulk actions</DropdownMenu.Label>
            <DropdownMenu.Separator />
            <DropdownMenu.Item>Mark read</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu>
      );

      await user.click(screen.getByRole('button', { name: 'Actions' }));

      expect(screen.getByText('Bulk actions')).toBeInTheDocument();
      expect(screen.getByRole('separator')).toBeInTheDocument();
    });
  });

  describe('Disabled items', () => {
    it('does not fire the handler for a disabled item', async () => {
      const user = userEvent.setup();
      const onSelect = vi.fn();

      render(
        <DropdownMenu>
          <DropdownMenu.Trigger>Actions</DropdownMenu.Trigger>
          <DropdownMenu.Content>
            <DropdownMenu.Item disabled onSelect={onSelect}>
              Mark read
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu>
      );

      await user.click(screen.getByRole('button', { name: 'Actions' }));

      const item = screen.getByRole('menuitem', { name: 'Mark read' });
      expect(item).toHaveAttribute('data-disabled');

      await user.click(item);
      expect(onSelect).not.toHaveBeenCalled();
    });
  });

  describe('Composition', () => {
    it('forwards the trigger ref', () => {
      const ref = vi.fn();

      render(
        <DropdownMenu>
          <DropdownMenu.Trigger ref={ref}>Actions</DropdownMenu.Trigger>
          <DropdownMenu.Content>
            <DropdownMenu.Item>Mark read</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu>
      );

      expect(ref).toHaveBeenCalled();
      expect(ref.mock.calls[0][0]).toBeInstanceOf(HTMLButtonElement);
    });

    it('renders a custom trigger element with asChild', () => {
      render(
        <DropdownMenu>
          <DropdownMenu.Trigger asChild>
            <button type="button" data-testid="custom-trigger">
              Custom
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Content>
            <DropdownMenu.Item>Mark read</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu>
      );

      const trigger = screen.getByTestId('custom-trigger');
      expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
    });

    it('applies a custom className to an item', async () => {
      const user = userEvent.setup();

      render(
        <DropdownMenu>
          <DropdownMenu.Trigger>Actions</DropdownMenu.Trigger>
          <DropdownMenu.Content>
            <DropdownMenu.Item className="custom-item">
              Mark read
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu>
      );

      await user.click(screen.getByRole('button', { name: 'Actions' }));
      expect(screen.getByRole('menuitem', { name: 'Mark read' })).toHaveClass(
        'custom-item'
      );
    });
  });

  describe('Checkbox items', () => {
    it('renders checkable items that expose their checked state', async () => {
      const user = userEvent.setup();

      render(
        <DropdownMenu>
          <DropdownMenu.Trigger>Scopes</DropdownMenu.Trigger>
          <DropdownMenu.Content>
            <DropdownMenu.CheckboxItem checked>
              read:tap
            </DropdownMenu.CheckboxItem>
            <DropdownMenu.CheckboxItem checked={false}>
              exec:notebook
            </DropdownMenu.CheckboxItem>
          </DropdownMenu.Content>
        </DropdownMenu>
      );

      await user.click(screen.getByRole('button', { name: 'Scopes' }));

      expect(
        screen.getByRole('menuitemcheckbox', { name: 'read:tap' })
      ).toHaveAttribute('aria-checked', 'true');
      expect(
        screen.getByRole('menuitemcheckbox', { name: 'exec:notebook' })
      ).toHaveAttribute('aria-checked', 'false');
    });

    it('shows a check indicator only on checked items', async () => {
      const user = userEvent.setup();

      render(
        <DropdownMenu>
          <DropdownMenu.Trigger>Scopes</DropdownMenu.Trigger>
          <DropdownMenu.Content>
            <DropdownMenu.CheckboxItem checked>
              read:tap
            </DropdownMenu.CheckboxItem>
            <DropdownMenu.CheckboxItem checked={false}>
              exec:notebook
            </DropdownMenu.CheckboxItem>
          </DropdownMenu.Content>
        </DropdownMenu>
      );

      await user.click(screen.getByRole('button', { name: 'Scopes' }));

      const checkedItem = screen.getByRole('menuitemcheckbox', {
        name: 'read:tap',
      });
      const uncheckedItem = screen.getByRole('menuitemcheckbox', {
        name: 'exec:notebook',
      });
      expect(checkedItem.querySelector('svg')).toBeInTheDocument();
      expect(uncheckedItem.querySelector('svg')).not.toBeInTheDocument();
    });

    it('reports the toggled state on click and keeps the menu open', async () => {
      const user = userEvent.setup();
      const onCheckedChange = vi.fn();

      render(
        <DropdownMenu>
          <DropdownMenu.Trigger>Scopes</DropdownMenu.Trigger>
          <DropdownMenu.Content>
            <DropdownMenu.CheckboxItem
              checked={false}
              onCheckedChange={onCheckedChange}
            >
              read:tap
            </DropdownMenu.CheckboxItem>
          </DropdownMenu.Content>
        </DropdownMenu>
      );

      const trigger = screen.getByRole('button', { name: 'Scopes' });
      await user.click(trigger);
      await user.click(
        screen.getByRole('menuitemcheckbox', { name: 'read:tap' })
      );

      expect(onCheckedChange).toHaveBeenCalledTimes(1);
      expect(onCheckedChange).toHaveBeenCalledWith(true);
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByRole('menu')).toBeInTheDocument();
    });

    it.each([
      ['Space', '{ }'],
      ['Enter', '{Enter}'],
    ])(
      'toggles the focused item with %s and keeps the menu open',
      async (_name, key) => {
        const user = userEvent.setup();
        const onCheckedChange = vi.fn();

        render(
          <DropdownMenu>
            <DropdownMenu.Trigger>Scopes</DropdownMenu.Trigger>
            <DropdownMenu.Content>
              <DropdownMenu.CheckboxItem
                checked
                onCheckedChange={onCheckedChange}
              >
                read:tap
              </DropdownMenu.CheckboxItem>
            </DropdownMenu.Content>
          </DropdownMenu>
        );

        const trigger = screen.getByRole('button', { name: 'Scopes' });
        await user.click(trigger);
        await user.keyboard('{ArrowDown}');
        expect(
          screen.getByRole('menuitemcheckbox', { name: 'read:tap' })
        ).toHaveFocus();

        await user.keyboard(key);

        expect(onCheckedChange).toHaveBeenCalledTimes(1);
        expect(onCheckedChange).toHaveBeenCalledWith(false);
        expect(trigger).toHaveAttribute('aria-expanded', 'true');
      }
    );

    it('moves focus between items with the arrow keys', async () => {
      const user = userEvent.setup();

      render(
        <DropdownMenu>
          <DropdownMenu.Trigger>Scopes</DropdownMenu.Trigger>
          <DropdownMenu.Content>
            <DropdownMenu.CheckboxItem checked>
              read:tap
            </DropdownMenu.CheckboxItem>
            <DropdownMenu.CheckboxItem checked={false}>
              exec:notebook
            </DropdownMenu.CheckboxItem>
          </DropdownMenu.Content>
        </DropdownMenu>
      );

      await user.click(screen.getByRole('button', { name: 'Scopes' }));
      const first = screen.getByRole('menuitemcheckbox', { name: 'read:tap' });
      const second = screen.getByRole('menuitemcheckbox', {
        name: 'exec:notebook',
      });

      await user.keyboard('{ArrowDown}');
      expect(first).toHaveFocus();
      await user.keyboard('{ArrowDown}');
      expect(second).toHaveFocus();
      await user.keyboard('{ArrowUp}');
      expect(first).toHaveFocus();
    });

    it('does not toggle a disabled item', async () => {
      const user = userEvent.setup();
      const onCheckedChange = vi.fn();

      render(
        <DropdownMenu>
          <DropdownMenu.Trigger>Scopes</DropdownMenu.Trigger>
          <DropdownMenu.Content>
            <DropdownMenu.CheckboxItem
              checked={false}
              disabled
              onCheckedChange={onCheckedChange}
            >
              read:tap
            </DropdownMenu.CheckboxItem>
          </DropdownMenu.Content>
        </DropdownMenu>
      );

      await user.click(screen.getByRole('button', { name: 'Scopes' }));
      const item = screen.getByRole('menuitemcheckbox', { name: 'read:tap' });
      expect(item).toHaveAttribute('data-disabled');

      await user.click(item);
      expect(onCheckedChange).not.toHaveBeenCalled();
    });

    it('still calls a caller-supplied onSelect handler', async () => {
      const user = userEvent.setup();
      const onSelect = vi.fn();
      const onCheckedChange = vi.fn();

      render(
        <DropdownMenu>
          <DropdownMenu.Trigger>Scopes</DropdownMenu.Trigger>
          <DropdownMenu.Content>
            <DropdownMenu.CheckboxItem
              checked={false}
              onSelect={onSelect}
              onCheckedChange={onCheckedChange}
            >
              read:tap
            </DropdownMenu.CheckboxItem>
          </DropdownMenu.Content>
        </DropdownMenu>
      );

      const trigger = screen.getByRole('button', { name: 'Scopes' });
      await user.click(trigger);
      await user.click(
        screen.getByRole('menuitemcheckbox', { name: 'read:tap' })
      );

      expect(onSelect).toHaveBeenCalledTimes(1);
      expect(onCheckedChange).toHaveBeenCalledWith(true);
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
    });

    it('applies a custom className alongside the item styles', async () => {
      const user = userEvent.setup();

      render(
        <DropdownMenu>
          <DropdownMenu.Trigger>Scopes</DropdownMenu.Trigger>
          <DropdownMenu.Content>
            <DropdownMenu.CheckboxItem className="custom-item">
              read:tap
            </DropdownMenu.CheckboxItem>
          </DropdownMenu.Content>
        </DropdownMenu>
      );

      await user.click(screen.getByRole('button', { name: 'Scopes' }));
      const item = screen.getByRole('menuitemcheckbox', { name: 'read:tap' });
      expect(item).toHaveClass('custom-item');
      expect(item).toHaveClass('item');
    });
  });
});
