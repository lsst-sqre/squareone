import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '../Button';
import Popover from './Popover';

describe('Popover', () => {
  describe('Basic rendering', () => {
    it('renders a collapsed trigger and no content until opened', () => {
      render(
        <Popover>
          <Popover.Trigger>Scopes</Popover.Trigger>
          <Popover.Content>Filter by scope</Popover.Content>
        </Popover>
      );

      const trigger = screen.getByRole('button', { name: 'Scopes' });
      expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  describe('Trigger', () => {
    it('renders the default trigger as a styled button with a chevron', () => {
      render(
        <Popover>
          <Popover.Trigger>Scopes</Popover.Trigger>
          <Popover.Content>Filter by scope</Popover.Content>
        </Popover>
      );

      const trigger = screen.getByRole('button', { name: 'Scopes' });
      expect(trigger).toHaveClass('trigger');
      expect(trigger.querySelector('svg')).toBeInTheDocument();
    });

    it('hides the chevron with showChevron={false}', () => {
      render(
        <Popover>
          <Popover.Trigger showChevron={false}>Scopes</Popover.Trigger>
          <Popover.Content>Filter by scope</Popover.Content>
        </Popover>
      );

      const trigger = screen.getByRole('button', { name: 'Scopes' });
      expect(trigger.querySelector('svg')).not.toBeInTheDocument();
    });

    it('uses a squared Button as the trigger with asChild', async () => {
      const user = userEvent.setup();

      render(
        <Popover>
          <Popover.Trigger asChild>
            <Button appearance="outline">Scopes</Button>
          </Popover.Trigger>
          <Popover.Content aria-label="Scope filter">
            Filter by scope
          </Popover.Content>
        </Popover>
      );

      const trigger = screen.getByRole('button', { name: 'Scopes' });
      // The Button keeps its own styling: no default trigger class or chevron.
      expect(trigger).not.toHaveClass('trigger');
      expect(trigger.querySelector('svg')).not.toBeInTheDocument();
      expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');

      await user.click(trigger);

      expect(trigger).toHaveAttribute('aria-expanded', 'true');
      expect(
        screen.getByRole('dialog', { name: 'Scope filter' })
      ).toBeInTheDocument();
    });

    it('forwards a ref to the trigger button', () => {
      const ref = vi.fn();

      render(
        <Popover>
          <Popover.Trigger ref={ref}>Scopes</Popover.Trigger>
          <Popover.Content>Filter by scope</Popover.Content>
        </Popover>
      );

      expect(ref).toHaveBeenCalled();
      expect(ref.mock.calls[0][0]).toBeInstanceOf(HTMLButtonElement);
    });
  });

  describe('Opening', () => {
    it('opens the content as a dialog when the trigger is clicked', async () => {
      const user = userEvent.setup();

      render(
        <Popover>
          <Popover.Trigger>Scopes</Popover.Trigger>
          <Popover.Content aria-label="Scope filter">
            Filter by scope
          </Popover.Content>
        </Popover>
      );

      const trigger = screen.getByRole('button', { name: 'Scopes' });
      await user.click(trigger);

      expect(trigger).toHaveAttribute('aria-expanded', 'true');
      const dialog = screen.getByRole('dialog', { name: 'Scope filter' });
      expect(dialog).toHaveTextContent('Filter by scope');
      expect(trigger).toHaveAttribute('aria-controls', dialog.id);
    });

    it('moves focus to the first focusable element in the content', async () => {
      const user = userEvent.setup();

      render(
        <Popover>
          <Popover.Trigger>Scopes</Popover.Trigger>
          <Popover.Content aria-label="Scope filter">
            <label>
              Filter scopes
              <input type="text" />
            </label>
            <button type="button">Clear</button>
          </Popover.Content>
        </Popover>
      );

      await user.click(screen.getByRole('button', { name: 'Scopes' }));

      expect(
        screen.getByRole('textbox', { name: 'Filter scopes' })
      ).toHaveFocus();
    });

    it('moves focus to the content itself when nothing in it is focusable', async () => {
      const user = userEvent.setup();

      render(
        <Popover>
          <Popover.Trigger>Scopes</Popover.Trigger>
          <Popover.Content aria-label="Scope filter">
            No scopes to choose from
          </Popover.Content>
        </Popover>
      );

      await user.click(screen.getByRole('button', { name: 'Scopes' }));

      expect(
        screen.getByRole('dialog', { name: 'Scope filter' })
      ).toHaveFocus();
    });
  });

  describe('Content', () => {
    it('aligns the content with the start of the trigger by default', () => {
      render(
        <Popover defaultOpen>
          <Popover.Trigger>Scopes</Popover.Trigger>
          <Popover.Content aria-label="Scope filter">
            Filter by scope
          </Popover.Content>
        </Popover>
      );

      expect(
        screen.getByRole('dialog', { name: 'Scope filter' })
      ).toHaveAttribute('data-align', 'start');
    });

    it('applies a custom className alongside the content styles', () => {
      render(
        <Popover defaultOpen>
          <Popover.Trigger>Scopes</Popover.Trigger>
          <Popover.Content aria-label="Scope filter" className="custom-content">
            Filter by scope
          </Popover.Content>
        </Popover>
      );

      const dialog = screen.getByRole('dialog', { name: 'Scope filter' });
      expect(dialog).toHaveClass('content');
      expect(dialog).toHaveClass('custom-content');
    });
  });

  describe('Open state', () => {
    it('opens on first render with defaultOpen', () => {
      render(
        <Popover defaultOpen>
          <Popover.Trigger>Scopes</Popover.Trigger>
          <Popover.Content aria-label="Scope filter">
            Filter by scope
          </Popover.Content>
        </Popover>
      );

      expect(
        screen.getByRole('dialog', { name: 'Scope filter' })
      ).toBeInTheDocument();
      // A modal popover hides the rest of the page, trigger included, from
      // assistive technology while it is open.
      expect(
        screen.getByRole('button', { name: 'Scopes', hidden: true })
      ).toHaveAttribute('aria-expanded', 'true');
    });

    it('follows open and reports changes through onOpenChange', async () => {
      const user = userEvent.setup();
      const onOpenChange = vi.fn();

      const { rerender } = render(
        <Popover open={false} onOpenChange={onOpenChange}>
          <Popover.Trigger>Scopes</Popover.Trigger>
          <Popover.Content aria-label="Scope filter">
            Filter by scope
          </Popover.Content>
        </Popover>
      );

      // Clicking the trigger asks to open, but the popover stays closed until
      // the caller passes open={true}.
      await user.click(screen.getByRole('button', { name: 'Scopes' }));
      expect(onOpenChange).toHaveBeenCalledWith(true);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

      rerender(
        <Popover open onOpenChange={onOpenChange}>
          <Popover.Trigger>Scopes</Popover.Trigger>
          <Popover.Content aria-label="Scope filter">
            Filter by scope
          </Popover.Content>
        </Popover>
      );
      expect(
        screen.getByRole('dialog', { name: 'Scope filter' })
      ).toBeInTheDocument();

      await user.keyboard('{Escape}');
      expect(onOpenChange).toHaveBeenLastCalledWith(false);
    });
  });

  describe('Closing', () => {
    const renderOpenPopover = async () => {
      const user = userEvent.setup();

      render(
        <>
          <p>Outside the popover</p>
          <Popover>
            <Popover.Trigger>Scopes</Popover.Trigger>
            <Popover.Content aria-label="Scope filter">
              <input type="text" aria-label="Filter scopes" />
              <Popover.Close>Done</Popover.Close>
            </Popover.Content>
          </Popover>
        </>
      );

      const trigger = screen.getByRole('button', { name: 'Scopes' });
      await user.click(trigger);
      expect(
        screen.getByRole('textbox', { name: 'Filter scopes' })
      ).toHaveFocus();

      return { user, trigger };
    };

    it('closes with Escape and returns focus to the trigger', async () => {
      const { user, trigger } = await renderOpenPopover();

      await user.keyboard('{Escape}');

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
      expect(trigger).toHaveFocus();
    });

    it('closes on a click outside and returns focus to the trigger', async () => {
      const { trigger } = await renderOpenPopover();

      // A modal popover makes the rest of the page inert to the pointer
      // (`pointer-events: none` on the body), so the click has to skip
      // user-event's pointer-events check to land outside.
      const user = userEvent.setup({ pointerEventsCheck: 0 });
      await user.click(screen.getByText('Outside the popover'));

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
      expect(trigger).toHaveFocus();
    });

    it('closes from Popover.Close and returns focus to the trigger', async () => {
      const { user, trigger } = await renderOpenPopover();

      await user.click(screen.getByRole('button', { name: 'Done' }));

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(trigger).toHaveFocus();
    });
  });
});
