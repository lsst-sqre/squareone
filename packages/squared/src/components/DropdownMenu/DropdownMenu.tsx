import * as DropdownMenuPrimitive from '@radix-ui/react-dropdown-menu';
import { Check, ChevronDown } from 'lucide-react';
import React, { forwardRef } from 'react';
import styles from './DropdownMenu.module.css';

// Main DropdownMenu component (Root)
export type DropdownMenuProps = {
  children: React.ReactNode;

  // Radix DropdownMenu Root props (explicitly typed to avoid exposing
  // internal Radix types)
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?(open: boolean): void;
  modal?: boolean;
  dir?: 'ltr' | 'rtl';
};

const DropdownMenuRoot = ({ children, ...props }: DropdownMenuProps) => {
  return (
    <DropdownMenuPrimitive.Root {...props}>
      {children}
    </DropdownMenuPrimitive.Root>
  );
};

DropdownMenuRoot.displayName = 'DropdownMenu';

// DropdownMenu.Trigger component
export type DropdownMenuTriggerProps = {
  children: React.ReactNode;
  /** Render the child element as the trigger instead of the default button. */
  asChild?: boolean;
  /** Show the chevron affordance on the default button trigger. */
  showChevron?: boolean;
} & React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Trigger>;

const DropdownMenuTrigger = forwardRef<
  HTMLButtonElement,
  DropdownMenuTriggerProps
>(({ children, asChild, showChevron = true, className, ...props }, ref) => {
  // When asChild is set the caller supplies the trigger element, so we pass
  // through without imposing the default button styling or chevron.
  if (asChild) {
    return (
      <DropdownMenuPrimitive.Trigger
        ref={ref}
        asChild
        className={className}
        {...props}
      >
        {children}
      </DropdownMenuPrimitive.Trigger>
    );
  }

  return (
    <DropdownMenuPrimitive.Trigger
      ref={ref}
      className={[styles.trigger, className].filter(Boolean).join(' ')}
      {...props}
    >
      {children}
      {showChevron && (
        <span className={styles.triggerIcon} aria-hidden="true">
          <ChevronDown />
        </span>
      )}
    </DropdownMenuPrimitive.Trigger>
  );
});

DropdownMenuTrigger.displayName = 'DropdownMenu.Trigger';

// DropdownMenu.Content component (portaled)
export type DropdownMenuContentProps = {
  children: React.ReactNode;
} & React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Content>;

const DropdownMenuContent = forwardRef<
  HTMLDivElement,
  DropdownMenuContentProps
>(({ children, className, sideOffset = 6, align = 'start', ...props }, ref) => {
  return (
    <DropdownMenuPrimitive.Portal>
      <DropdownMenuPrimitive.Content
        ref={ref}
        className={[styles.content, className].filter(Boolean).join(' ')}
        sideOffset={sideOffset}
        align={align}
        {...props}
      >
        {children}
      </DropdownMenuPrimitive.Content>
    </DropdownMenuPrimitive.Portal>
  );
});

DropdownMenuContent.displayName = 'DropdownMenu.Content';

// DropdownMenu.Item component
export type DropdownMenuItemProps = {
  children: React.ReactNode;
} & React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Item>;

const DropdownMenuItem = forwardRef<HTMLDivElement, DropdownMenuItemProps>(
  ({ children, className, ...props }, ref) => {
    return (
      <DropdownMenuPrimitive.Item
        ref={ref}
        className={[styles.item, className].filter(Boolean).join(' ')}
        {...props}
      >
        {children}
      </DropdownMenuPrimitive.Item>
    );
  }
);

DropdownMenuItem.displayName = 'DropdownMenu.Item';

// DropdownMenu.CheckboxItem component
export type DropdownMenuCheckboxItemProps = {
  children: React.ReactNode;
  /** Whether the item is checked. Pair with `onCheckedChange` to control it. */
  checked?: boolean;
  /** Called with the item's new checked state each time it is toggled. */
  onCheckedChange?(checked: boolean): void;
  /** Make the item inert: it is skipped by keyboard navigation and cannot be
   * toggled. */
  disabled?: boolean;
} & Omit<
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.CheckboxItem>,
  'checked' | 'onCheckedChange' | 'disabled'
>;

/**
 * A checkable menu item, so a `DropdownMenu` can act as a multi-pick
 * checklist (for example, a filter by several values at once).
 *
 * Renders with `role="menuitemcheckbox"` and `aria-checked`, and shows a check
 * mark when `checked`. Clicking the item, or pressing Space or Enter while it
 * is focused, calls `onCheckedChange` with the toggled state. Unlike
 * `DropdownMenu.Item`, selecting a checkbox item leaves the menu open so
 * several items can be toggled in one visit; Escape or a click outside closes
 * it.
 */
const DropdownMenuCheckboxItem = forwardRef<
  HTMLDivElement,
  DropdownMenuCheckboxItemProps
>(({ children, className, onSelect, ...props }, ref) => {
  return (
    <DropdownMenuPrimitive.CheckboxItem
      ref={ref}
      className={[styles.item, className].filter(Boolean).join(' ')}
      onSelect={(event) => {
        onSelect?.(event);
        // Radix closes the menu after a selection unless the event is
        // cancelled; keep it open so several items can be toggled in turn.
        event.preventDefault();
      }}
      {...props}
    >
      {/* The slot keeps its width whether or not the check is rendered, so
          labels line up across checked and unchecked items. */}
      <span className={styles.itemIndicatorSlot} aria-hidden="true">
        <DropdownMenuPrimitive.ItemIndicator className={styles.itemIndicator}>
          <Check />
        </DropdownMenuPrimitive.ItemIndicator>
      </span>
      {children}
    </DropdownMenuPrimitive.CheckboxItem>
  );
});

DropdownMenuCheckboxItem.displayName = 'DropdownMenu.CheckboxItem';

// DropdownMenu.Label component
export type DropdownMenuLabelProps = {
  children: React.ReactNode;
} & React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Label>;

const DropdownMenuLabel = forwardRef<HTMLDivElement, DropdownMenuLabelProps>(
  ({ children, className, ...props }, ref) => {
    return (
      <DropdownMenuPrimitive.Label
        ref={ref}
        className={[styles.label, className].filter(Boolean).join(' ')}
        {...props}
      >
        {children}
      </DropdownMenuPrimitive.Label>
    );
  }
);

DropdownMenuLabel.displayName = 'DropdownMenu.Label';

// DropdownMenu.Separator component
export type DropdownMenuSeparatorProps = React.ComponentPropsWithoutRef<
  typeof DropdownMenuPrimitive.Separator
>;

const DropdownMenuSeparator = forwardRef<
  HTMLDivElement,
  DropdownMenuSeparatorProps
>(({ className, ...props }, ref) => {
  return (
    <DropdownMenuPrimitive.Separator
      ref={ref}
      className={[styles.separator, className].filter(Boolean).join(' ')}
      {...props}
    />
  );
});

DropdownMenuSeparator.displayName = 'DropdownMenu.Separator';

// Export as compound component
export const DropdownMenu = Object.assign(DropdownMenuRoot, {
  Trigger: DropdownMenuTrigger,
  Content: DropdownMenuContent,
  Item: DropdownMenuItem,
  CheckboxItem: DropdownMenuCheckboxItem,
  Label: DropdownMenuLabel,
  Separator: DropdownMenuSeparator,
});

export default DropdownMenu;
