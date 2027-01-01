# SKADI-110: Skadi player reads a system message and claims its complete gift once

## Purpose

Verify the inbox, unread badge, formatted content, images and persistent one-time gift collection.

## Scope

Skadi canvas inbox, Frey PostgreSQL/API, Forseti superadmin message history.

## Preconditions

- Development stack; run `bash Skadi/tests/messages.sh`.
- The guarded development fixture creates one superadmin, two Skadi wallets and an offline-only account.
- The fixture inserts one shared message and deliveries only to its two players, avoiding notifications to unrelated accounts.

## Test data

| Input                   | Value                                                 |
| ----------------------- | ----------------------------------------------------- |
| Accounts and request ID | Unique UUID per invocation                            |
| Gift                    | 125 coins, 7 gems, 2 silver tickets, 1 gold ticket    |
| Body                    | Bold, italic, underlined text and a same-origin image |
| Expiration              | Seven days from sending                               |

## Steps and expected results

| Step | Action                                                     | Expected result                                                                                                                                           |
| ---- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | Log into Skadi                                             | The inbox loads at sign-in and the Mail button shows an unread count of 1                                                                                 |
| 2    | Open the inbox, then a message                             | Title and date on the left. A centered translucent icon gives way to the formatted body and deadline. Opening clears the badge without granting resources |
| 3    | Resize to landscape phone, scroll the letter to its bottom | Both sizes show all four images and counts in one centered row above the complete claim button                                                            |
| 4    | Claim gifts                                                | The four header balances update, previews dim to half opacity and the button becomes disabled                                                             |
| 5    | Repeat claims, reopen and reload                           | Reopening uses cached messages. Reloading fetches the inbox once and preserves the balances and claimed state                                             |
| 6    | Check other accounts                                       | Other recipient remains unread; offline account has no notification                                                                                       |
| 7    | Open Forseti as superadmin                                 | The form offers no expiration by default and 1, 3, 7, 15 and 30 days. History shows the deadline, full body, image and gifts                              |

## Cleanup and isolation

The runner traps exit and deletes this UUID's shared message, deliveries and accounts. No test message is broadcast to other users. Retries require a fresh runner invocation.

## Implementation and coverage

- Implemented in [skadi-messages.spec.ts](../tests/skadi-messages.spec.ts), test `SKADI-110: Skadi player reads a system message and claims its complete gift once`.
- Real services prove reading and claims. Frey unit/API tests prove recipient selection, broadcast deduplication, permissions, pagination and rollback; Forseti unit tests prove composition and send retries.
