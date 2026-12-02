---
'@lsst-sqre/squared': patch
---

Keyboard users keep their place through `DataTable`'s "Load more". While a page loads, the button stays focused: it shows its spinner and is marked `aria-disabled` and `aria-busy` rather than natively disabled, which dropped focus to the page body, and it ignores further presses until `isLoadingMore` clears. When the last page arrives and the footer goes away while its button holds focus, focus moves to the first row that page appended, so the next Tab continues into the new rows instead of starting again from the top of the page. Focus is left alone when the footer goes away while focus is elsewhere. Body rows are now focusable from script (`tabIndex={-1}`, so Tab still passes over them), in both the plain and the detail-row layouts.
