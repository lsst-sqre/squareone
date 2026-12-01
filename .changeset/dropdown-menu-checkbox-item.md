---
'@lsst-sqre/squared': minor
---

`DropdownMenu.CheckboxItem` adds a checkable item to `DropdownMenu`, so a menu can act as a multi-pick checklist, such as a filter by several values at once. Control each item with `checked` and `onCheckedChange` (and make it inert with `disabled`). A checked item shows a check mark in a fixed-width slot before its label, so labels stay aligned whether or not an item is checked. Clicking an item, or pressing Space or Enter while it is focused, toggles it and leaves the menu open so several items can be picked in one visit. Items expose `role="menuitemcheckbox"` with `aria-checked` and are reachable with the arrow keys. The new `DropdownMenuCheckboxItemProps` type is exported.
