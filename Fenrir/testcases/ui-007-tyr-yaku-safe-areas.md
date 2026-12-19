# UI-007: Player can scroll yaku without moving navigation inside iPhone PWA safe areas

## Purpose

Keep Tyr's yaku selection inside the space remaining after iPhone Home Screen
safe areas are reserved. Only the yaku list should scroll; navigation and fu/dora
controls must remain visible. Multiple winner tabs must not widen the screen or
introduce horizontal scrolling.

## Scope

Tyr's hand selection layout, with real Frey authentication and a Mimir session.

## Preconditions

- Running development stack and Fenrir's Chromium browser.
- Account setup uses development confirmation codes or the configured guarded
  account fixture API, as described in the Fenrir README.
- The case creates an administrator, four players, a tournament event, and a
  session independently through the real APIs.

## Test data

| Input                     | Value or generation rule                                        |
| ------------------------- | --------------------------------------------------------------- |
| Accounts and event        | Fresh accounts and a UUID event title for every attempt         |
| Hands                     | Tsumo and single/double/triple ron, independent test attempts   |
| Rules and language        | RRC with atamahane/abortives disabled; Russian labels           |
| Yakuhai                   | Aggregated for tsumo/double ron, separate for single/triple ron |
| Portrait PWA geometry     | 393 × 852 CSS pixels; top inset 62, bottom inset 34             |
| Landscape PWA geometry    | 852 × 393 CSS pixels; left/right insets 62, bottom inset 21     |
| Ordinary browser geometry | 393 × 759 CSS pixels; no safe-area insets                       |

## Steps and expected results

| Step | Action                                                                                               | Expected result                                                                                                                               |
| ---- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | Sign in as a registered player, select the event, and enter the configured winners and ron discarder | The real yaku selection screen opens                                                                                                          |
| 2    | Apply each viewport and safe-area configuration                                                      | Tyr reserves those insets; its screen has no vertical or horizontal overflow, and the document has no horizontal overflow                     |
| 3    | Visit every winner tab using Next; inspect both tab arrows, Back/Next, and fu/dora selectors         | The selected yaku list is fully visible without horizontal overflow; every control fits completely inside the app's safe-area bounds          |
| 4    | Swipe up through yaku, then scroll to the end and swipe up again                                     | The list scrolls and its last yaku is fully visible; controls remain inside the safe area; the screen and document stay at scroll offset zero |
| 5    | Use Previous to return to the first winner, then tap Back after all geometries                       | The first winner is fully visible; player selection opens                                                                                     |

## Cleanup and isolation

Accounts, event, and session are retained in the development database. Every
attempt creates unique data; no round is submitted. The browser context isolates
authentication and safe-area emulation from other tests. No email is sent by
development account creation.

## Implementation and coverage

- Status: implemented.
- Implementation: [tyr-layout.spec.ts](../tests/tyr-layout.spec.ts),
  `UI-007: Player can scroll yaku without moving navigation inside iPhone PWA safe areas`,
  parameterized by outcome and winner count.
- Coverage limits: Chromium emulates mobile touch and the CSS safe-area values
  supplied by an iPhone PWA. It does not install an iOS Home Screen app or run
  Mobile Safari. Physical iPhone PWA verification remains a separate manual check.
- Manual check: open Tyr from an iPhone Home Screen installation, enter yaku
  selection, scroll through the list and past both ends, and rotate the phone.
  Back/Next and fu/dora controls should remain fully visible above the home
  indicator without scrolling the whole screen. Repeat with single, double, and
  triple ron, visit every winner tab in both directions, and check that the
  screen cannot scroll horizontally. Repeat in a regular Safari tab.
