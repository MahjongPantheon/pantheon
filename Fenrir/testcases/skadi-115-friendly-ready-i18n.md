# SKADI-115: Friendly-game Ready controls use the selected language

## Purpose

Regression coverage for T07: the friendly-game Ready button must use the existing
translation catalogue, including Russian **Готов**.

## Run

```sh
./run task Fenrir run skadi-friendly-i18n.spec.ts --project=chromium-isolated --no-deps --workers=1 --retries=0
```

## Steps and expected results

1. Open a friendly room in each supported language: English, Russian, Belarusian,
   German, Korean, Japanese, Chinese and EMA (English fallback).
2. The button and accessible labels on ready checkmarks use the same localized
   Ready text. The button starts unpressed and fits inside the canvas.
3. Click the button. The pressed state and local ready checkmark appear, keeping
   the localized text. Existing players' checkmarks retain their localized label.
4. Click again. The local checkmark disappears and the button becomes unpressed
   without reverting to English.

The preview uses the actual Rust controls, translated through the browser bridge,
and browser pointer input toggles the fixture room's ready state.
