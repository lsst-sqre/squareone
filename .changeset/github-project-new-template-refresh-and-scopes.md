---
'squareone': patch
---

Keep the template choice on `/admin/github-projects/new` when the template list fails to refresh, and name a link's dropped scopes only when they apply

- When the templates had loaded and a later refresh of them failed (the browser tab regaining focus while Gafaelfawr answers 502, say), the Template select was replaced by a note that the project could only be registered directly, while the page still provisioned from the template chosen before. Now the select stays, with the choice, and a warning above it says the template list could not be refreshed, with "Reload templates". A first load that fails still shows the note and registers directly.
- A link with a scope the form doesn't offer named that scope as left out even when the link also chose a template, whose scopes the project takes instead. Now the note shows only when the project is registered directly: with no template, with a template that isn't on offer, or once "None" is chosen. While a linked template loads, the page holds the note back.
- While the first load of the templates waits for a network connection, a link that names a template waits for it, as it does while the templates load, rather than showing the full form.
