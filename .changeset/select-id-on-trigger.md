---
'@lsst-sqre/squared': patch
---

`Select` now puts its `id` on the trigger button, so a `<label htmlFor>` (or `FormField.Label`) pointing at that id is associated with the select. Before, the id went to Radix's `Select.Root`, which renders no element, and clicking the label did nothing. Clicking the label now activates the select as Radix does for any click that a mouse press on the trigger did not start: the list opens with focus on the chosen option, and Escape returns focus to the trigger. The trigger's accessible name still comes from the `aria-label` that `Select` sets.
