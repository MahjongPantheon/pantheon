# Skadi rendering baselines

`skadi-meld-layout.json` records physical tile matrices from the retired Babylon
renderer at Git revision `2d4cf926`. It covers Chi, Pon, open Kan and added Kan
from every supplier direction, plus closed Kan. The browser test checks those
same matrices at all four viewpoints using the canonical Rust client.

These are fixed geometry expectations, not generated Rust output. Update only
after reviewing an intentional layout change. Existing screenshot baselines stay
in their Playwright snapshot directories.
