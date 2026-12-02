---
'@lsst-sqre/squared': minor
---

New `Popover` component: a panel of interactive content, such as a filter with a text box and a checklist, anchored to a trigger button. It is a thin wrapper over Radix UI's Popover, composed like `DropdownMenu`:

- `Popover` (root) owns the open state: uncontrolled by default, or controlled with `open` and `onOpenChange`; `defaultOpen` sets the initial state. It is modal by default (`modal`), like `DropdownMenu`: focus stays inside the popover and the rest of the page is inert while it is open.
- `Popover.Trigger` renders a styled button with a chevron, like `DropdownMenu.Trigger`; `showChevron={false}` hides the chevron, and `asChild` uses your own element, such as a squared `Button`, as the trigger.
- `Popover.Content` is the panel (`role="dialog"`; name it with `aria-label` or `aria-labelledby`), rendered in a portal and aligned with the start of the trigger 6px below it by default. Its surface matches the dropdown menu's border, radius, shadow and open and close animation, on adaptive tokens that are right in the dark theme. Content taller than the space beside the trigger scrolls inside the panel.
- `Popover.Close` closes the popover from inside it, for example a "Done" button.

Opening the popover moves focus to the first focusable element in it; Escape, a click outside, or `Popover.Close` closes it and returns focus to the trigger. The `PopoverProps`, `PopoverTriggerProps`, `PopoverContentProps` and `PopoverCloseProps` types are exported.
