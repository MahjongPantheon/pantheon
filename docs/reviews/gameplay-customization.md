# Gameplay customization — 26 November 2026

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
stores them without a database migration. The optional game service captures them for each new match and applies them to
its participant, broadcast and replay presentations. Deploy matching regenerated
protocol clients with the consuming services.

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

## Deployment and validation

These controls are part of the optional online-game integration and remain hidden
unless `VITE_ENABLE_PANTHEON_ADDON=true`. See [the rollout guide](../technical/optional-online-addon.md).
Apply Mimir migration `20261126000000` before deploying the supporting backend.
The public installation does not need a local game engine, Rust/WASM packages or
game containers. The optional add-on supplies its own runtime and game validation.

Use the public Forseti/Sigrun tests for control visibility, independent flags and
server rendering; Mimir tests cover validation and persisted rules. The shared
protocol sources and regenerated clients remain the integration contract.
