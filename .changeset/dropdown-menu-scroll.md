---
'@lsst-sqre/squared': patch
---

A `DropdownMenu` with more items than fit on screen now scrolls instead of being clipped. The menu opens no taller than the space beside its trigger and scrolls its items vertically, so every item can be reached with the mouse wheel, the scrollbar, or the arrow keys, which scroll the highlighted item into view. A menu that fits renders as before, with no scrollbar.
