# ZEN-006: Plain replay loader

In `tests/skadi-zen.spec.ts`, enable Zen and retain a selected shop background. Hold a real replay
fixture download. The replay loading title and single progress bar appear without visible background
image controls. Advance 11 seconds: the center of the loader stays identical, without a pan or
crossfade, and no café or selected background images are requested. Release the replay and wait for
the table controls to become enabled. Background images remain unrequested throughout preparation.
