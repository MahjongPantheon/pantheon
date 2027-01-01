# SKADI-117: Red-five markers match the artwork pigment

## Purpose

Regression coverage for T12: the identification dot and the main glyph use the
same red pigment for the character, circle and bamboo fives.

## Run

```sh
./run task Fenrir run skadi-red-five-colors.spec.ts --project=chromium-isolated --no-deps --workers=1 --retries=0
```

## Cases and expected results

1. Prepare each of the three tile artwork styles with labels enabled and disabled.
2. Read the actual prepared tile-face atlas used by the native renderer.
3. For each red five, the opaque center of its dot matches the dominant red ink
   outside the marker and its pale outline.
4. The corresponding ordinary five has no matching red marker.

The six cases check all three suits in all artwork and annotation combinations.
The existing red-ink unit tests preserve white details, antialiasing and alpha;
tile-artwork browser tests cover result hands and concealed Kans.
