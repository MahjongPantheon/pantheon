# SKADI-100: Delayed portrait loading indicator

`tests/skadi-portrait-loading.spec.ts` holds a real character portrait request while
using the normal character-selector preview. Before one second, no loading indicator
or loading text is visible. After one second, a 48px animated ring appears with its
center at three quarters of the screen width and half the height.

Two captures show the indicator moving while an observer verifies zero GUI canvas
repaints. The animation uses a shader and no downloaded image. Release the portrait:
the image appears, the indicator disappears, and the outfit action remains available.
Reduced motion uses a static ring. Loading errors keep their existing error message.
