# SKADI-108: Replay tile cues

Run against the development stack:

```sh
./run task Fenrir run skadi-replay-tiles.spec.ts --project=chromium --workers=1 --retries=0
```

The ordinary replay loader receives a deterministic round with four tenpai hands.
Show all hands and verify that each hand highlights tiles in another seat's waits,
while a tile matching only its owner's wait stays normal. Discard a drawn tile and
check its darker material; discard a tile from within the next hand and check its
normal material. When that discard changes the hand's waits, previous danger cues
clear. Step backward, switch viewpoint, and hide other hands to check restoration
and hidden-tile cleanup. Capture both the all-hands highlights and river materials.

This uses real Babylon rendering and replay controls without accounts or a game
socket. Njord unit tests separately check history in released watch snapshots.
