# Ura-dora scoring correction

Reported replay: `948ce301-aa6e-42d1-935a-c02dc18ab715`, East 2, honba 0.
The captured physical hand is `23478m56777p345s`, winning on 6m. Bot 1 is the
dealer, declared riichi, and has one ordinary 5p. The visible indicator is East;
the ura indicator is 4p (physical ID 51). Pon on the riichi discard broke ippatsu.
The correct result is Tanyao, Pinfu, Riichi and one Ura dora: 4 han, 30 fu,
11,600 points. The archived result is 3 han, 30 fu, 5,800 points.

`RoundStateManager.getIndicators(true)` used the current move player's riichi
flag to decide whether to read ura. On Ron that player is the discarder, so a
riichi winner incorrectly lost ura when the discarder had not declared riichi.
The getter now honors its explicit argument; each winning player's eligibility
is already supplied by Ron/Tsumo scoring. Chankan uses the same Ron path.

The scoring package accepts only a combined dora list and reports its full bonus
as ordinary Dora. Njord now splits the ura part into the existing Uradora yaku
entry after scoring, preserving calculated han, fu, limits and payments. Counting
includes the winning tile, all four Kan tiles and repeated opened ura indicators.
Yakuman results without dora remain untouched. Existing clients and tenhou6
export already support the separate Uradora entry; no contract change is needed.

The original saved replay and account/event results are historical records and
are not rewritten by this fix. Future settlements and replay files use the
correct result. No production data was modified during investigation.

Validation through the development containers:

- The initial focused regression reproduced 3 han instead of 4 for the reported
  Ron. With a riichi discarder, it exposed the separate Dora/Uradora label bug.
- All 12 focused tests pass: the exact hand/payment, both discarder flags,
  non-riichi wins, private wait previews, visible/ura overlap, repeated kan-ura,
  Tsumo, Chankan, mixed simultaneous Ron, yakuman, a winning-tile ura, four ura
  in an Ankan with a red five, and four-recipient authoritative settlement.
- `./run test Njord`: 437 tests passed, including live match/session completion
  and replay round-trip suites.
- `./run lint Njord`: lint, format and type checks passed; logs reviewed.
