# SKADI-002: Initial deal has the expected visible and concealed tiles

## Purpose

Verify the initial Babylon table and canvas overlay against known tile data and a visual baseline.
The reviewed image includes smooth illustrated shading, warm ivory tile bodies,
honey backs, a mauve frame, sage felt, soft plum shadows and legible tile artwork.
Rendering retains one contact-shadow batch and no shadow-map render targets.

## Scope

Skadi's development scene harness, real Redux projection, Babylon scene, and overlay.

## Preconditions

- The development stack and Fenrir run with SKADI_URL pointing to Skadi's Vite server.
- A fresh browser context uses a 960 by 720 viewport and device scale 1.
- Production builds skip this case because they exclude the harness.

## Test data

| Input      | Value                                                             |
| ---------- | ----------------------------------------------------------------- |
| Scenario   | initial-deal; the incoming closed hand is unsorted                |
| Human hand | 4, 8, 12, 16, 40, 44, 48, 72, 76, 80, 108, 112, 124; drawn tile 0 |
| Opponents  | Three hands of 13 concealed placeholders                          |

## Steps and expected results

| Step | Action                               | Expected result                                                                                                                                |
| ---- | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | Open /**scene-tests** and await idle | Resources, animation queue, Babylon animations, fonts and avatars settle; Eidolon 1 is visible.                                                |
| 2    | Inspect the real scene graph         | Human tiles match the fixture in visual order and are pickable; each opponent has 13 concealed, noninteractive tiles; no discards are visible. |
| 3    | Capture the table and overlay        | initial-deal.png matches the reviewed baseline. No page, console, or game-socket errors occur.                                                 |

## Cleanup and isolation

Each context has its own fixture store and scene. No accounts, sockets to Njord, or persistent server data are created. Failure reports attach a scene description and image.

## Implementation and coverage

- Status: Implemented.
- Implementation: [skadi-scene.spec.ts](../tests/skadi-scene.spec.ts), `SKADI-002: Initial deal has the expected visible and concealed tiles`.
- Coverage limits: One fixed viewport, hand, camera, and Chromium environment. Real-service behavior is covered separately by SKADI-001.
- Proposed improvements: Additional viewports and meld/declaration scenarios.
