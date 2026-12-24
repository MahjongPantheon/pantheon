# SKADI-101: GPU reward animation

`tests/skadi-artwork-preparation.spec.ts` opens character and crystal reward previews.
Both the glow and subject finish their one-time texture preparation. Captures separated
by animated frames must differ while a GUI observer records zero canvas repaints.
The reveal mask, subject tint, floor ripples and particles use prepared artwork plus
shader uniforms. Shader and page errors fail the test, and settled screenshots are saved.
