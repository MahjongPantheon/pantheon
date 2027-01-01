# SKADI-112: Complete mail remains reachable in short landscape windows

## Purpose

Regression coverage for T03: the selected message, rewards and claim button must
share a scrollable pane, independent of the message list.

## Preconditions

Development Skadi and Fenrir containers. Run `./run task Fenrir run
skadi-mail-scroll.spec.ts --project=chromium-isolated --no-deps --workers=1 --retries=0`.
The preview supplies a long letter and four gifts to the actual Rust renderer.

## Steps and expected results

1. Open a long letter at 568×320, 640×360 or 1280×576. Its footer starts below
   the visible pane and the scrollbar includes the complete letter and gifts.
2. Reach the bottom with the wheel, touch swipes or keyboard focus respectively.
   The last paragraph, all four gifts and the complete claim button are visible.
   Keyboard focus scrolls only the detail pane; the message list stays at its top.
3. Resize to 896×300. The footer remains reachable and the scroll offset stays
   clamped to the document limit.
4. Select another letter. Its scroll position starts at the top.
5. Open a short letter with gifts. Its text, rewards and claim button fit without
   a detail scrollbar.

The real-service claim and idempotency checks remain in
[SKADI-110](skadi-110-messages.md).
