# SKADI-102: Prepared declaration textures

`tests/skadi-artwork-preparation.spec.ts` waits for a real table and its declaration
resources, then plays Ron and Tsumo for the same seat. None of the four cached portrait
textures or the shared seven-row declaration title atlas may repaint during playback.
The atlas is an internal resource, excluded from canvas UI semantics. Existing declaration
preview cases verify placement, portrait clipping, title offsets and mirroring.
