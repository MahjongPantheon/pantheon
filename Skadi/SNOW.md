# Seasonal snow and sakura

Snow and sakura share a small Rust particle simulation on the existing WebGL
canvas. Their seasons use the device's local calendar, including both endpoints.

| Effect        | Available              | Saved preference      |
| ------------- | ---------------------- | --------------------- |
| Snow          | December 20–January 10 | `skadi.snowEnabled`   |
| Sakura petals | March 20–April 10      | `skadi.sakuraEnabled` |

Each defaults to on during its own season and has its own settings checkbox and
saved opt-out for future seasons. A checkbox is hidden outside its own period;
it is also hidden during gameplay, spectating and replays. Effects run only on
menu screens: entering any table clears the particles and releases the GPU
painter, while returning to menus resumes the saved preference. Disabling one
effect never disables the other. The seasons do not overlap, so a
single simulation and GPU batch serve the active effect. Outside either season,
no particles are simulated, drawn or allocated. An open page updates at local
midnight without a reload. Zen and reduced motion also disable the effects.
Decorations do not intercept input or change game state.

The simulation uses 60 Hz fixed steps, capped at six steps per frame. Gravity
and size-dependent air resistance give airborne flakes terminal speeds around
62–78 logical pixels per second (±12% around 70). Each flake keeps this variation
when settling and falling again from a hidden button/container or a pile edge;
its initial falling speed varies too. Two slow wind waves and a per-flake flutter produce drifting paths.
Returning from a hidden tab resumes the weather without replaying elapsed time.

Each visible button and bordered container contributes its horizontal top,
excluding the top-right corner cut. Containers use the actual painted outline;
joined tabbed containers use their exposed tab headers. Clipped-off tops and
unbordered backgrounds contribute no support. The UI collects these native
ledges during painting, independently of development inspection; pressed offsets,
modal replacement and scrolling update them too. Buttons
that move keep their snow; a disappearing or resized ledge releases its grains.
On each encounter a flake has a 40% chance to settle; otherwise it passes through
and can settle on a lower surface. Rejection is remembered across simulation
steps, so the same crossing never rerolls the probability every frame. A later
upward impulse can start a fresh encounter after the flake clears that surface.

Settled snow uses approximately 3-pixel columns and 2.2-pixel layers. A column
more than one grain taller than a neighbor sheds its top grain toward the lower
side. Edge overflow becomes airborne. This approximates gravity and the angle
of repose without a general rigid-body engine or particle-pair collision search.
Released snow can land on lower buttons. Clicks/taps impart a radial impulse
within 90 logical pixels, with strength falling off with distance and a small
upward lift. This ejects the nearby portion of a pile while leaving distant snow.

The pool holds at most 1,536 grains, with about 26 snowflakes or 13 sakura petals
arriving per second. Grains
fade and melt after 35–60 simulated seconds; warm buttons also melt the oldest
bottom grain above eight layers, keeping labels clear and storage bounded.
These are decorative approximations: wind does not erode settled snow, and a
relaxing column settles vertically without simulating every grain contact.

One procedural GPU point batch draws falling and settled particles above the UI.
Snow uses small pale circles. Sakura uses pink, tapered petals at three times
the snow sprite scale, with a
shallow cleft, individual rotation and flutter. Settled petals flatten along the
ledge and stop rotating; their gravity, speed variation, 40% settling chance,
pile relaxation, support removal and click impulses use the same simulation.
The native vertex arena and GPU buffer are retained; snow requires no images,
Canvas painting, backdrop uploads, extra DOM overlay, worker messages or new
frame loop. Live physics runs alongside native picking and physical animation.
The shader/buffer are created only when snow first draws, and recreate with the
renderer after WebGL context restoration.

Validation through the development containers:

```sh
./run test Skadi
./run lint Skadi Fenrir
./run task Skadi wasm
./run task Fenrir run skadi-snow.spec.ts --project=chromium --workers=1 --retries=0
./run task Fenrir run skadi-snow-settings.spec.ts skadi-sakura.spec.ts --project=chromium --workers=1 --retries=0
```

Native tests cover piles, wind/terminal speed, mass conservation, support removal,
lower supports, local impulses, edge avalanches, clipping/transforms, long sessions
and bounded resume steps. Fenrir checks actual pixels at densities 1/2, live menu
navigation, unchanged UI paint counts, Zen/reduced motion, table exclusions and
resuming the saved preference after leaving a table.
