---
'@lsst-sqre/squared': minor
---

`Button` accepts a `focusableWhenLoading` opt-in for a control that stays where it is while its action runs, such as a "Load more" button. A loading button is natively `disabled` by default, which drops keyboard focus from it; with `focusableWhenLoading` it is instead marked `aria-disabled` (and `aria-busy`), keeps the same spinner and look, and ignores clicks and key presses, including the form submission or navigation they would trigger, until `loading` clears. Setting `disabled` still disables it natively. Buttons without the opt-in behave as before.
