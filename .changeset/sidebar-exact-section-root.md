---
'squareone': patch
---

Stop highlighting "Overview" on an admin page whose own sidebar item is hidden

- A sidebar item can now be marked `exact`: it is highlighted only on its own page, never as the ancestor of a page beneath it. The admin "Overview" (`/admin`) and the settings "Account" (`/settings`) section roots are `exact`, because they are not the parents of the pages beside them.
- An admin page whose item is filtered out of the sidebar no longer highlights "Overview". For example, `/admin/github-projects/3`, opened from a link by an admin without the GitHub projects scopes, used to give "Overview" the active style and `aria-current="true"`; now no item is highlighted there.
- Every other item is still highlighted, as an ancestor, on the pages beneath it, and a sub-page still wins over its parent.
