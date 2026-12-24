# Rendering regression fixtures

These are data captures of the retired renderer, verified against Rust before
removal. The implementation remains available in Git history at `2d4cf926`.

- `declaration-effects.json`: vertex counts, position bounds and alpha totals
  for four effect styles at four animation times, captured from the former
  `app/gui/scene/effects/geometry.ts`.
- `tile-shadow.rgba`: the 64 × 64 RGBA contact-shadow mask.
- `center-shadow.rgba`: the 128 × 128 RGBA center-shadow mask.

`cargo test` checks the native renderer against these fixed captures. Regenerate
or update them only after reviewing an intentional visual change. They do not
require another renderer, container, account or browser connection.
