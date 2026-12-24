# SKADI-099: Character selector preparation

`tests/skadi-character-performance.spec.ts` opens the full local character collection
from the home preview. Browser instrumentation records avatar draw sources, animation-frame
gaps and Long Animation Frame entries through the first second of the entrance animation.
All avatar draws must use prepared ImageBitmaps, with zero encoded HTMLImageElement avatar
draws. No Babylon SVG measuring iframe may exist for the ordinary menu icons.
Timing samples are attached for review; structural assertions avoid hardware-dependent thresholds.

The supplied December 15 trace showed consecutive main-thread tasks of about 139 ms
and 129 ms on this transition: repeated hidden SVG frame creation and deferred AVIF decoding
inside the first canvas texture upload. The 1.4-second profiler startup is instrumentation
overhead and is not included in the application bottleneck. A local before/after run reduced
11 measuring frames to zero and replaced all 108 encoded avatar draws with bitmap draws.
