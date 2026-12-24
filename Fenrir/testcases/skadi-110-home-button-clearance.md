# SKADI-110: Main-screen button clearance

Sign in with a development fixture account and open the main screen. At 1280- and
960-pixel widths, hold each of Common lobby and Event lobbies.
The group reserves eight logical pixels around its buttons. Check that the right
and bottom gold borders move with the press and remain visible, including on the
last row. Move outside before releasing so the screen stays open. Capture all
two pressed states at full size.
Buttons are centered in the left half and measure 400 × 72 logical pixels, with
28px text and 48px between rows. The My team and Settings buttons use 72px
squares; their bottom borders remain visible while pressed at both scales.

```sh
./run task Fenrir run skadi-button-press.spec.ts --project=chromium --workers=1 --retries=0 --grep SKADI-110
```

This uses normal sign-in, pointer input, real GUI bounds and screenshot pixels.
It creates an ordinary fixture account through the standard Fenrir account helper.
