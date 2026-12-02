---
'squareone': patch
---

Make one click submit the GitHub project and template forms, and point the "Maximum lifetime" label at its select

- The register, edit, new template and edit template forms under `/admin/github-projects` check their fields when submitted rather than when a field loses focus. Before, pressing the submit button with focus in an invalid field showed that field's error, which moved the button out from under the pointer, so the click missed and the form had to be submitted again. Malformed values are still caught before anything is sent, with each error shown on its field and focus moved to the first invalid one; after a submit has shown errors, each one updates as its field is edited.
- Clicking the "Maximum lifetime" label on these forms, the "Template" label on `/admin/github-projects/new`, and the "Token expiration" label on the token forms now opens that select, through the squared `Select`'s fix.
