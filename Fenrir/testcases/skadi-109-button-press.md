# SKADI-109: Button shadows and press feedback

Sign in with a fixture account. At 1280- and 960-pixel widths, hold the
Common lobby button with the pointer and with Enter. Inspect the rendered screenshot pixels:
the gold surface border and ivory label move together two logical pixels right
and down. Review the normal/pressed screenshots for the lighter, smaller shadow.
Its hit target stays fixed too. Moving outside or removing keyboard focus cancels
the press and restores the normal surface and shadow. Capture both visual states.

```sh
./run task Fenrir run skadi-button-press.spec.ts --project=chromium --workers=1 --retries=0
```

The test uses screenshots and real input without replacing drawing or event handlers.
It cancels activation before release, so the lobby is not opened. The focused Skadi
unit test also checks shadow opacity/size and matching checkmark movement at three scales.
