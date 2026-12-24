# SKADI-106: Lobby portrait scale and centered results artwork

Compare regular female/male portraits and a bond outfit on home, in the lobby,
in character selection and on the winner page. All 37 assets must match their
framing dimensions and share a face reference size of 23.75% of the design height,
25% larger than the male-calibrated reference, with a 10% top margin above the head.
Full outfit inspection retains the artwork's original dimensions. Normalized image size
and top offset should match across screens at desktop and compact landscape sizes.
On results, center the artwork and nameplate in the free space
between the score panel's right edge and the screen's right edge. The portrait
must stay behind the scores, with a translucent backing for readability.
The confirmation countdown belongs in the bottom-left, followed by a middot and the
winning-hand number, clear of the Continue button.

Run `./run task Fenrir run skadi-portrait-framing.spec.ts --project=chromium --workers=1 --retries=0`.
The test saves lobby and results screenshots for visual review.
