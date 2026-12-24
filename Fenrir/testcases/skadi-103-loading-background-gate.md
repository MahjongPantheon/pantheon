# SKADI-103: Loading background eligibility

`tests/skadi-loading-background-gate.spec.ts` uses the real loader with fixed progress
in its development preview, a selected background and a controlled animation clock.

- At 20%, no background is visible or requested before one second. After one second,
  selected artwork starts loading. Once shown, it remains visible if progress reaches 95%.
- At exactly 70% and at 90%, the loader stays plain beyond one second without requesting
  any selected artwork.
- Hiding a loader at 600ms prevents artwork requests when its former deadline passes.

Focused unit checks cover 69% versus 70%, unknown progress and starting another load.
Bootstrap cases check a real painted logo during the handoff to a plain canvas. Replay
uses the same combined progress for its visible bar and background decision; an already
near-complete replay stays plain through download and table preparation.
Zen retains its unconditional plain loading screen.

`skadi-bootstrap-loading.spec.ts` also fixes progress while measuring GPU background
animation: ten-second zoom/pan, half-second eased blend, framebuffer colors at center and
above center, zero GUI paints during panning and at most two at transition visibility
changes. Sampling off center detects bitmap orientation mistakes. The default preview's
300 ms progress timer must be disabled for the redraw measurement. Before eligibility,
background GPU layers are absent as well as artwork requests. Bitmap upload buffers remain
open for context restoration while visible, then close when hiding releases the textures. Logo handoff is checked
at both 1× and 2× density, including optional artwork failure.
