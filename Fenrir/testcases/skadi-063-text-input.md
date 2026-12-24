# SKADI-063: Players can select text and keep chat focus during updates

## Purpose

Verify editing in native Forseti login fields and Babylon chat fields and uninterrupted chat typing during menu updates.

The first Tab stop is the selected login header; the next enters its form.
Inactive headers are reached with Left/Right or Home/End rather than Tab.

## Scope

Skadi browser UI, Frey authentication and Njord common-lobby chat.

## Preconditions

- Development stack and Fenrir are running.
- The test creates one ordinary account independently through the existing fixture helper.
- Browser starts unauthenticated, in landscape orientation.

## Test data

| Input                | Value                                                   |
| -------------------- | ------------------------------------------------------- |
| Email selection      | `hello@example.test`                                    |
| Password replacement | `temporary password`, replaced with fixture credentials |
| Chat message         | `Focus regression check`                                |
| Unsent draft         | `draft with selection`                                  |
| Incoming message     | `An incoming focus check`, sent from another tab        |
| Long draft           | `A long café draft 😀 ` repeated eight times            |

## Steps and expected results

| Step | Action                                                                        | Expected result                                                                                         |
| ---- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| 1    | Tab from the selected native login tab into Email, then Password              | Browser focus follows the form controls                                                                 |
| 2    | Fill the native email/password fields                                         | Password stays masked and browser input works                                                           |
| 3    | Replace credentials and log in with Enter                                     | Home opens through real Frey authentication                                                             |
| 4    | Open common lobby and send with Enter                                         | Njord echoes the message, draft clears, and the same native input remains focused                       |
| 5    | Type a draft, select two characters, receive another tab's message and resize | The same input keeps focus and selection through both rebuilds; Backspace removes just those characters |
| 6    | Double-click the remaining draft                                              | Whole draft is selected                                                                                 |
| 7    | Enter a long Unicode draft and edit with Home/Delete and End                  | Edits apply at the requested ends of scrolled text; double-click still selects the whole draft          |

## Cleanup and isolation

Browser context and the second authenticated tab close normally. One fixture account and its common-lobby messages are retained in the development environment. Credentials are unique per attempt; the test does not send email.

## Implementation and coverage

- Implemented in [skadi-text-input.spec.ts](../tests/skadi-text-input.spec.ts), test `SKADI-063: Text fields support visible selection and keep chat focus during updates`.
- Screenshots capture the chat caret and selected chat. Skadi unit tests assert caret blinking, highlight geometry, scrolling and Unicode password masking.
- Canvas controls are also checked for bold colored usernames, ordinary message text and stable username color across incoming messages and resizing.
- Platform-specific mobile keyboards are outside this browser case.
