# SKADI-111: Isolated native authentication tabs

Run `./run task Fenrir run skadi-login-tabs.spec.ts --project=chromium --workers=1 --retries=0`.

- At 1280px and 960px landscape widths and 2x density, Forseti's native active tab
  joins its content. Inactive tabs are darker and 3 CSS pixels shorter.
- Email/password, code phrase and username tabs retain their values when switching
  with the pointer or Left/Right/Home/End. Tab enters the selected form.
- The document background is transparent, and tabs, content and buttons have square
  corners. No page headings or visible Code phrase caption appear.
- The iframe fits each form with 16px gaps. Action buttons fit their text and align
  right. Errors share the action row on the left. Anonymous play sits outside the
  panel with a 44px top margin.
- Opening settings or rotating the device hides the iframe without discarding it.
  Returning restores the existing input values.
- A delayed iframe response leaves an indeterminate loading indicator visible;
  forged readiness messages cannot remove it. Only the nonce-bound, expected
  iframe reports its rendered height and readiness.

Unit tests cover auth validation, registration credentials, ready/lock messages,
origin and nonce validation. Account and mobile browser journeys cover real Frey
email/code authentication, registration, anonymous play and native mobile input.
