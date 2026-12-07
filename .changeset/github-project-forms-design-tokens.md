---
'squareone': patch
---

Space the GitHub project and template forms with the design system's spacing and radius tokens

The forms on `/admin/github-projects/new` and `/admin/github-projects/templates/new`, and the edit forms on the project and template detail pages, named spacing and radius tokens that are not defined anywhere, so their hard-coded fallbacks always applied. They now use the fixed `--sqo-space-*-fixed` scale and `--sqo-border-radius-1` of `@lsst-sqre/global-css`. Every spacing value keeps its size except the widest gaps (between the fields of a form, inside the constraints and token identity sections, and between the notes, template select and form of `/admin/github-projects/new`), which go from 1.5rem to `--sqo-space-md-fixed` (1.25rem), a quarter rem tighter.
