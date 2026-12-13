---
'@lsst-sqre/squared': minor
---

`Modal` accepts an `onCloseAutoFocus` handler, called once the modal has closed, to place keyboard focus. A `Modal` has no trigger of its own to return focus to, so without the handler focus drops to the page body when it closes. Call `event.preventDefault()` in the handler and focus the element that should have focus, such as the control that opened the modal or, when that control has gone (a deleted row's button, say), a stable neighbor.
