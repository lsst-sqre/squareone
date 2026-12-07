import * as PopoverPrimitive from '@radix-ui/react-popover';
import { ChevronDown } from 'lucide-react';
import type React from 'react';
import { forwardRef } from 'react';
import styles from './Popover.module.css';

// Main Popover component (Root)
export type PopoverProps = {
  children: React.ReactNode;

  // Radix Popover Root props (explicitly typed to avoid exposing internal
  // Radix types)

  /** Whether the popover is open on first render, when uncontrolled. */
  defaultOpen?: boolean;
  /** Whether the popover is open. Pair with `onOpenChange` to control it. */
  open?: boolean;
  /** Called with the new open state each time the popover opens or closes. */
  onOpenChange?(open: boolean): void;
  /**
   * Whether the popover is modal. Defaults to `true`, like `DropdownMenu`:
   * while it is open, focus stays inside it, the rest of the page is inert to
   * the pointer and hidden from assistive technology, and a click outside
   * closes it and returns focus to the trigger. With `modal={false}` the page
   * stays interactive, and a click outside closes the popover but leaves focus
   * where the click put it.
   */
  modal?: boolean;
};

/**
 * A panel of interactive content (a text box, a checklist, a few buttons)
 * anchored to a trigger button, built on Radix UI's Popover.
 *
 * Reach for it when a control needs more than a list of actions: a filter
 * with a text box and checkboxes, for example. For a list of actions or a
 * checklist on its own, use `DropdownMenu`, whose menu roles give arrow-key
 * navigation and typeahead; for picking one value in a form, use `Select`.
 *
 * Compose it from `Popover.Trigger`, `Popover.Content`, and optionally
 * `Popover.Close`. Opening the popover moves focus to the first focusable
 * element inside it (or to the popover itself when it holds none); Escape, a
 * click outside, or `Popover.Close` closes it and returns focus to the
 * trigger.
 */
const PopoverRoot = ({ children, modal = true, ...props }: PopoverProps) => {
  return (
    <PopoverPrimitive.Root modal={modal} {...props}>
      {children}
    </PopoverPrimitive.Root>
  );
};

PopoverRoot.displayName = 'Popover';

// Popover.Trigger component
export type PopoverTriggerProps = {
  children: React.ReactNode;
  /**
   * Render the child element (for example a squared `Button`) as the trigger
   * instead of the default button. The child keeps its own styling and gets
   * no chevron.
   */
  asChild?: boolean;
  /** Show the chevron affordance on the default button trigger. */
  showChevron?: boolean;
} & React.ComponentPropsWithoutRef<typeof PopoverPrimitive.Trigger>;

/**
 * The button that opens and closes the popover. It exposes
 * `aria-haspopup="dialog"`, `aria-expanded`, and `aria-controls`.
 *
 * Renders a styled button with a chevron by default, like
 * `DropdownMenu.Trigger`; set `showChevron={false}` to hide the chevron, or
 * `asChild` to use your own element as the trigger.
 */
const PopoverTrigger = forwardRef<HTMLButtonElement, PopoverTriggerProps>(
  ({ children, asChild, showChevron = true, className, ...props }, ref) => {
    // When asChild is set the caller supplies the trigger element, so we pass
    // through without imposing the default button styling or chevron.
    if (asChild) {
      return (
        <PopoverPrimitive.Trigger
          ref={ref}
          asChild
          className={className}
          {...props}
        >
          {children}
        </PopoverPrimitive.Trigger>
      );
    }

    return (
      <PopoverPrimitive.Trigger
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
      </PopoverPrimitive.Trigger>
    );
  }
);

PopoverTrigger.displayName = 'Popover.Trigger';

// Popover.Content component (portaled)
export type PopoverContentProps = {
  children: React.ReactNode;
} & React.ComponentPropsWithoutRef<typeof PopoverPrimitive.Content>;

/**
 * The popover surface, rendered in a portal so it escapes overflow clipping.
 * It has `role="dialog"`; give it an accessible name with `aria-label` or
 * `aria-labelledby`.
 *
 * Tune placement with `side`, `align` (`start` by default), and `sideOffset`
 * (`6` by default). Content taller than the space beside the trigger scrolls
 * inside the popover rather than running off screen.
 */
const PopoverContent = forwardRef<HTMLDivElement, PopoverContentProps>(
  ({ children, className, sideOffset = 6, align = 'start', ...props }, ref) => {
    return (
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          ref={ref}
          className={[styles.content, className].filter(Boolean).join(' ')}
          sideOffset={sideOffset}
          align={align}
          {...props}
        >
          {children}
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    );
  }
);

PopoverContent.displayName = 'Popover.Content';

// Popover.Close component
export type PopoverCloseProps = {
  children: React.ReactNode;
  /**
   * Render the child element (for example a squared `Button`) as the close
   * control instead of a plain, unstyled button.
   */
  asChild?: boolean;
} & React.ComponentPropsWithoutRef<typeof PopoverPrimitive.Close>;

/**
 * A control inside `Popover.Content` that closes the popover and returns focus
 * to the trigger, such as a "Done" button. It renders a plain, unstyled
 * button; pass `asChild` to use a squared `Button` instead.
 */
const PopoverClose = forwardRef<HTMLButtonElement, PopoverCloseProps>(
  ({ children, ...props }, ref) => {
    return (
      <PopoverPrimitive.Close ref={ref} {...props}>
        {children}
      </PopoverPrimitive.Close>
    );
  }
);

PopoverClose.displayName = 'Popover.Close';

// Export as compound component
export const Popover = Object.assign(PopoverRoot, {
  Trigger: PopoverTrigger,
  Content: PopoverContent,
  Close: PopoverClose,
});

export default Popover;
