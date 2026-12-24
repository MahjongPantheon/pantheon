# Gameplay customization — 26 November 2026

The optional game controls require `VITE_ENABLE_PANTHEON_ADDON=true`; see the
[public rollout guide](../technical/optional-online-addon.md).

Pantheon online games now have a separate API event type (`EVENT_TYPE_PANTHEON`).
Mimir retains its existing online event storage and platform ID, so existing
Pantheon events appear under the new type without moving registrations or history.
Forseti exposes the supported gameplay options on **Online event settings**;
Sigrun shows the same choices in the public rules preview. Event metadata and
visibility controls remain in Basic settings. External replay, ruleset tuning,
and yaku tuning controls are hidden for Pantheon games.

## Defaults for new Pantheon events

| Setting | Default |
| --- | --- |
| Starting points | 25,000 |
| Tonpuusen | Disabled |
| Agariyame | Disabled |
| Bankruptcy / tobi | Disabled |
| Atamahane | Disabled |
| Kazoe yakuman | Enabled |
| Kiriage mangan | Disabled |
| Kuitan | Enabled |
| Akadora | Enabled, one red five per suit |
| Turn duration | 20+5 |
| Dora highlights | Enabled |
| Wait popups | Enabled |

## Event assistance controls — 14 December 2026

Forseti exposes **Dora highlights** and **Wait popups** independently in Pantheon
event settings. Disabling highlights removes the dora glow and indicator hover
outline. Disabling popups hides optional discard and revealed-tenpai wait hints,
including their hand values. Dora indicators, red tile artwork, scoring, legal
actions, Draw announcements and required hand reveals retain their behavior.

RulesetConfig stores the optional negative flags `disable_dora_highlights` and
`disable_wait_popups`; absent or false means enabled. Mimir's existing rules JSON
stores them without a database migration. Njord captures them for each new match,
skips disabled hint calculations, and sends positive `doraHighlights`/`waitPopups`
flags in participant snapshots, delayed broadcasts and replay metadata. Skadi
defaults older snapshots and external replays to enabled. Deploy the regenerated
protocol clients with Forseti, Mimir, Njord and Skadi.

Validation: repository-wide container lint/format/type checks passed. The Skadi,
Njord, Mimir and Forseti unit suites passed (2,979 tests; Mimir retains 12 existing
skips). Tests cover independent flags, legacy defaults, persisted edits, private
snapshots, reconnects, delayed broadcasts, recorded replay metadata and mandatory
tenpai hand reveals with hints disabled. SKADI-011 passed with four real players
and both aids disabled; SKADI-108 passed for enabled and disabled replay aids.
Both Zen browser checks also passed, including reload confirmation/cancellation
and the absence of the switch during gameplay.

## Assumptions and questions for review

- **Clock notation:** the first number is a shared reserve per player per round;
  the second is the free allowance for each decision. Thus 20+5 keeps the existing
  20-second reserve and 5-second decisions. Choices are 60+20, 30+10, 20+5 and 10+3.
  Confirm that the reserve should reset every round rather than every session.
- **Agariyame:** follow Mimir's existing interpretation: both a dealer win and
  dealer tenpai after an exhaustive draw can end the final round when the dealer
  is the sole score leader after payments. A tie continues. Abortive draws
  continue. Confirm whether online agariyame should instead apply only to wins.
- **Session length:** Pantheon events have no goal-score extension into an extra
  wind. East 4 (tonpuusen) or South 4 ends when the dealer rotates, with repeats
  continuing unless agariyame or bankruptcy finishes the session.
- **Bankruptcy:** zero points is allowed; negative points end the session after
  the atomic round settlement. The 1,000-point riichi requirement applies only
  while bankruptcy is enabled, matching the requested grouping and Mimir's rule.
- **Starting points:** require a positive multiple of 100. Confirm whether other
  positive integer amounts should be permitted.
- **Existing events:** retain their existing gameplay choices, including prior
  Tenhou-derived defaults. The additive migration supplies only the previously
  absent akadora (enabled) and clock (20+5) settings. Common-lobby defaults remain
  unchanged.
- **Other settings:** existing rating/uma/oka settings remain stored, while new
  Pantheon events use their preset values. Unsupported gameplay controls are
  hidden; extra winds and nagashi mangan are disabled and honba stays 100 per
  opponent. Confirm whether rating customization should later have its own tab.
- **Settings lifetime:** a session captures its rules at matchmaking. Changing
  event settings does not change a game already in progress. Completed sessions
  carry their original starting points so Mimir can validate their balances even
  if the organizer has changed that setting meanwhile. Event-level rating rules
  continue to apply when results are recorded.

## Scoring library and development setup

The neighboring `riichi-rust` checkout now supports `allow_kazoe_yakuman`, default
true for compatibility. False caps ordinary 13+ han hands at sanbaiman, while
natural yakuman remain unaffected. High han calculations avoid integer overflow.
`riichi-rs` uses that local Rust checkout, exposes the option in both wrappers and
TypeScript declarations, and builds both WASM packages.

Build the packages before installing Njord/Skadi dependencies:

```sh
cd ../riichi-rs
./build.sh
cd ../pantheon
./run deps --update Njord Skadi
```

After rebuilding the WASM packages while development containers are running,
refresh pnpm's installed copies and restart the watchers:

```sh
./run exec Njord pnpm install --force --frozen-lockfile
./run exec Skadi pnpm install --force --frozen-lockfile
./run restart-watcher Njord
./run restart-watcher Skadi
```

Njord uses `../riichi-rs/release/node` and Skadi uses
`../riichi-rs/release/bundlers`. Development/source Compose mounts them read-only;
production Compose builds supply matching BuildKit contexts. The wrapper build
script preserves these release directories so rebuilding does not invalidate
existing bind mounts. Production images
include the packages and need no neighboring checkout at runtime. The three
repositories must be delivered together; the scoring changes are local and have
not been published. Direct Docker image builds must supply `riichi_node` or
`riichi_bundlers` (and Njord's existing `mahjong_bot_node`) contexts. The existing
GitHub image workflow does not yet provision these neighboring local packages.

Apply Mimir migration `20261126000000` before deploying. No service ports changed.

## Validation

- All twelve root service unit suites were exercised. Forseti's new event-type
  branches were covered to retain its 85% coverage gate. Random live-wall and kan
  replacement draws in two old Njord meld fixtures were stabilized after exposing
  duplicate physical tiles in their manually supplied hands.
- Repository-wide lint, formatting and type checks passed; the affected services
  were checked again after the final contract change.
- Infrastructure regression checks passed for shared dev/source/image modes and
  both architectures, including the new read-only scoring-package mounts.
- The Rust scorer passed 44 native tests; both WASM packages were rebuilt.
- SKADI-011 exercised a real four-player event with 35,000 starting points,
  akadora disabled and 60+20 clocks, including persisted Forseti settings and the
  Sigrun preview. SKADI-031 completed and recorded a customized 35,000-point
  tonpuusen session with 30+10 clocks, checked the archived rules and confirmed
  common-lobby games remain unrecorded. Both browser flows passed.
- The existing protocol linter still reports pre-existing formatting violations
  in the schemas, including unchanged atoms.proto line 480 and existing Frey/Mimir
  declarations. None of its reported violations concern the added fields.
