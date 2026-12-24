# SKADI-046: Scored waits on discard hover

Verify one popup per hovered discard with all winning tiles and a value label for
each. Use the closed hand `234567p23456789s` and the existing Ron scorer:

| Discard | Waits       | Values           |
| ------- | ----------- | ---------------- |
| 2 sou   | 3, 6, 9 sou | No yaku for each |
| 9 sou   | 2, 5, 8 sou | 1 han for each   |
| 3 sou   | 2 sou       | No yaku          |
| 8 sou   | 9 sou       | No yaku          |
| 5 sou   | 6, 9 sou    | No yaku for each |
| 6 sou   | 2, 5 sou    | No yaku for each |

Pin discards and 4/7 sou do not leave tenpai and have no popup. Keeping 9 sou
prevents Tanyao, so those waits have no yaku. The popup must disappear on pointer
leave and after selection, without blocking the discard click.

The value appears above each tile, and the number of copies outside public melds
and discards appears below it. The fixture exposes one 2 sou and a 5 sou Pon whose
claimed tile is also in a river: the 9 sou discard shows counts 3, 1 and 4 for
2/5/8 sou. Count the claimed physical tile once and combine red and ordinary fives.

Run `./run task Fenrir run skadi-scene.spec.ts --grep SKADI-046 --project=chromium --workers=1 --retries=0`.
The test hovers all fourteen physical tiles and attaches a rendered popup image.

Run `./Skadi/tests/multiplayer.sh --grep SKADI-046` for the same hand through the
real engine, Redis, sockets and canvas. Check private per-player projections,
all three values in one popup, reconnect restoration and clearing after discard.
Engine tests also cover open hands, legal discards, mixed dora values, confirmed
Riichi, no yaku with dora and distinct red-five discards.
