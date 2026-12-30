# Skadi rendering baselines

`skadi-meld-layout.json` supplies Chi, Pon, open Kan and added Kan from every
supplier direction, plus closed Kan. The browser test checks their physical
spacing, supplier orientation, table contact, added-kan offsets and consistent
canonical poses at all four viewpoints. Expectations use the requested
26 × 19 × 15 mm tile proportions, independently of Rust output.

The former Babylon matrix captures were retired when the physical model changed.
Screenshot baselines stay in their Playwright snapshot directories; review every
intentional visual change before updating them.
