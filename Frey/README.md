## Frey: player authenticity verification & personal info management

![Frey](www/freyhires.png?raw=true 'Frey')

**Frey** is a low-level backend for [Mimir](https://github.com/MahjongPantheon/pantheon/tree/master/Mimir) (storage service),
[Tyr](https://github.com/MahjongPantheon/pantheon/tree/master/Tyr) (mobile assistant),
[Forseti](https://github.com/MahjongPantheon/pantheon/tree/master/Forseti) (user profile and administration service), and
[Sigrun](https://github.com/MahjongPantheon/pantheon/tree/master/Sigrun) (rating tables and visualizations). Frey provides authentication service
and players' personal data storage.

### Features

Frey is a simple authentication service with abilities of personal data storage. This includes:

- Player auth info storage to allow universal log-in within all pantheon services;
- Storage of personal info (like nicknames, avatars, links with social networks, etc).
- ACL abilities: Frey can decide if user can do something or not.
- And many more...

### Developer information

#### Skadi system messages

Apply `20261216-online-messages` and `20261217-online-message-expiration` before
deploying the updated clients. Messages
store their subject, restricted Markdown body, sending date and gift amounts once
in `online_message`. `online_message_recipient` stores each recipient's read and
claimed flags. Broadcasts target enabled people with an existing `online_rating`
wallet at send time, excluding tournament bots. This wallet is the existing proxy
for a Skadi account; offline-only people, guests and future Skadi accounts receive
no historical deliveries.

Messages stay available indefinitely by default. A sender can set a lifetime of
1, 3, 7, 15 or 30 days, each measured as 24 hours from the send time. Frey
excludes expired messages from inboxes and rejects late claims immediately.
The Frey image installs `cron/expire_messages.ts` in the crontab to remove
expired deliveries every minute. Rebuild the image to deploy the schedule.
Cleanup preserves sent history, request IDs and resources already claimed.

Sending and sent history require authenticated superadmin credentials. Retrying
`SendOnlineMessage` with its original request ID returns the same broadcast;
changing its contents under that ID is rejected. Player APIs always scope access
to the authenticated recipient. Opening marks a message read without awarding
anything. Claiming adds coins, gems and both ticket types together under the
delivery and wallet locks, committing the claimed flag in the same transaction.
Concurrent requests, shop purchases and lost-response retries cannot duplicate
or overwrite gifts. Lists use descending ID cursors and pages of 30 messages.

`./run test Frey` covers persistence, broadcast eligibility, API permissions,
concurrent sends/claims/spending, retries, pagination, expiration and rollback.

#### Skadi gem shop

Apply `20261213-online-shop` before deploying the shop client. `GetOnlineShop`
returns prices, ownership, active items and the existing gem balance.
`BuyOnlineShopItem` charges five gems for a custom stick, tile back, surface or background;
owned items and the free defaults are safe to repeat without another charge.
`SelectOnlineShopItems` replaces one category, validates ownership, requires one
stick/back/surface and allows zero or more backgrounds. Purchases and selections lock
the same `online_rating` row used by outfit funding and game rewards. The stable
catalog is in `Common/shop.ts`; artwork and translated names belong to Skadi.
Apply `20261223-won-backgrounds` to index the challenge-win lookup.
The eight `initialBackgroundIds` are available to buy immediately. Other backgrounds
appear only after a recorded challenge win for at least one character in their
reviewed `backgroundCharacters` cast. Starter or legacy character ownership alone
does not qualify, and acknowledging a result does not remove its unlock. The shop
filters its catalogue on the server and rejects direct purchases of hidden items.
Previously purchased backgrounds remain visible and usable. Prices are unchanged;
unlocking a background makes it available to purchase, without granting ownership.
Golden cedar is the free tile-back default, including for accounts created before
that category existed; custom tile-back selection uses the existing shop columns.
`GetOnlineShop` also provides coin prices for Magic tools: silver/gold tickets
cost 12,000/18,000 coins and one crystal costs 3,000 coins.
`BuyOnlineMagicTool` returns the current account and character collection, and
shares the existing `online_character_action` receipt ledger. Crystal purchases
use its `CRYSTAL` product type; no additional migration is needed. The account
row lock serializes coin spending and gem rewards with every other wallet operation.
Retries reuse the same request ID, charge once and return current balances.
`./run test Frey` includes transaction, concurrency, persistence and Twirp checks.

#### First-time Little Sparrow welcome

Apply the additive `20261222-online-welcome` migration before deploying the
welcome client. `online_rating.welcome_completed` defaults to false for existing
and new accounts. `GetOnlineAccount` exposes it, and authenticated
`CompleteOnlineWelcome` locks the caller's wallet and grants 3,000 coins and
three silver tickets together with the flag. Concurrent calls and retries grant
this gift only once. Apply `20261223-welcome-gifts` to start new wallets at zero;
existing balances are preserved. Skadi sends it
only after the final story message is closed and waits for confirmation before
opening the menu. Code-phrase accounts use the same persistent flag; anonymous
identities remain outside Frey and skip the welcome entirely.

#### Code-phrase accounts

Apply the additive `20261208-code-accounts` and `20261208-code-accounts-index`
migrations before deploying this feature. `person.code_account` defaults to false
and has the `person_code_account` index. Offline eligibility queries should filter
on `code_account = false`; title searches do this by default. Online callers can
set `include_code_accounts`, and personal-info responses expose the flag.

`RegisterCodeAccount` reserves a unique nickname and returns a code phrase once.
Only the existing salted password hashes are retained. `AuthorizeCodePhrase`
uses those same authentication helpers. Guest identities live in Njord's Redis
store and never create Frey people, wallets or ratings.

Authenticated code-phrase accounts can request full registration. Email confirmation
at Forseti's `/profile/complete/confirm/:code` updates the same person ID and clears
the flag, preserving characters and game data. Until confirmation the original
credentials work; afterwards the phrase and its old authentication token stop
working. Pending confirmations expire after one hour, are single-use, and are
replaced by newer requests. Email claims are checked again at confirmation and
serialized with normal registration and administrative email changes. Existing
emails are rejected; this flow never links or merges accounts.

#### Account statistics

`GetAccountStatistics` requires enabled, authenticated superadmin credentials.
It returns current human account totals (including disabled accounts, excluding
tournament bots) and enabled accounts whose latest login lies in the preceding
30-day UTC window. The response includes both window timestamps. It exposes no
per-person data and does not imply historical year-end snapshots. Forseti uses
it on the annual-report page. No migration is required.

#### Test coverage

`./run test Frey` runs Vitest and the external test server with V8 coverage enabled.
The server captures its executed sources and flushes its counters before teardown.
Both processes use Vitest's V8-to-Istanbul AST converter and source maps; `nyc`
merges their source coverage. Generated tsx module helpers are excluded, and
function/branch locations are aligned by their original source nodes so the same
code is counted once across the two transforms. The combined
text, HTML, LCOV, and JSON reports are written to `Frey/coverage/` (open
`coverage/index.html` for the HTML report). Each run clears the previous reports
and preserves Vitest's failing exit status while still reporting coverage.

The debug flows (`./run test --verbose Frey` and `./run task Frey test-noserver`) continue to run
Vitest directly without collecting server coverage.

The combined report must reach at least 85% for lines, statements, functions, and
branches. Coverage tooling regression tests run before the suite and verify that
source alignment preserves counters and rejects ambiguous mappings.

#### Request metrics

Completed RPCs enqueue duration gauges without waiting for Hugin. Each API worker
keeps at most 128 pending metric keys and sends batches of up to 64 through one
HTTP request at a time, scheduled after 100 ms. Repeated pending samples for the
same method replace the earlier value, matching Hugin's last-value gauge storage.
New keys are dropped when the queue is full. Exports retain only the destination
and metric scalars, outside the request's async context.

Each export has a one-second deadline covering headers and body consumption.
Acknowledgement bodies are drained without buffering; responses exceeding 16 KiB
are cancelled. Failed batches are discarded without retries. Metrics are best
effort and pending samples may be lost on worker shutdown; telemetry failures
never change the RPC result.

#### Profile lookup memory

Apply the additive `20261129-player-nickname` migration before deploying nickname
support. `Person.nickname` is separate from the existing profile title and is
public in profile lookups. Account creation and profile updates accept an optional
nickname; omitting it during an update preserves the current value. Values are
trimmed, normalized to NFC, and limited to 12 Unicode code points without control
characters. A partial unique index enforces uniqueness regardless of case, including
concurrent claims. Empty values and `NoName` (in any case) clear the nickname;
online clients display `NoName` for these accounts. Deleting an account clears its
nickname and frees it for reuse. The profile title retains its existing use for
event administration and ratings.

Authenticated `UpdateOnlineNickname` accepts only the caller's online nickname.
It requires an email-confirmed account, rejects code-phrase accounts even for
internal calls, and leaves offline names and other profile fields unchanged.
The same database index handles conflicting and concurrent names with an
`already_exists` error. Skadi hosts Forseti's isolated editor for this operation.

Profile queries select the response fields explicitly. The existing per-person Redis
cache also retains the hash, superadmin flag, and last-login timestamp used by
authentication; password salts and reset-token fields are excluded. Cache keys,
expiry, and invalidation remain the same, so old entries shrink as they expire.

Bulk profile and Majsoul nickname requests deduplicate inputs and query at most
250 identifiers at a time. Online lookups also page results by person ID in groups
of 250, since a Tenhou ID or Majsoul nickname can match multiple people. Each page
is converted directly into the response before reading the next page. Responses
remain complete and retain their existing private-data permission checks; their
memory usage still grows with the number of people returned.

#### Password recovery and avatar authorization

Password recovery links expire after one hour and are single-use. Requesting a new
link, changing a password, or a superadmin updating the account email invalidates
previous links. Reset tokens are random and only their SHA-256 hashes are stored.
The `20261028-expire-password-reset` migration adds the expiry field and retires
all previously issued reset links. Apply Frey migrations before deploying this code.

Frey sends `INTERNAL_QUERY_SECRET` to Gullveig for avatar uploads. Configure the
same nonempty secret in both services and deploy their updates together; public
clients upload through Frey's authenticated profile API.

#### E2E test data RPCs

The Frey Twirp API at `/v2/common.Frey/` includes `E2eCreateAccounts`,
`E2eRegisterPlayers`, and `E2eUnregisterPlayers`. They are enabled only when
`E2E_TEST_MODE=1`, which is set in `Env/.env.e2e`. Every call also requires the
`X-Current-Person-Id` and `X-Auth-Token` headers of an authenticated Frey
superadmin. The internal-query secret does not grant access to these RPCs.

`E2eCreateAccounts` accepts `people`, a list of 1–100 `PersonsCreateAccountPayload`
records, and returns `personIds` in the same order. Use distinct email addresses
for each test run. `E2eRegisterPlayers` and `E2eUnregisterPlayers` accept an
`eventId` and 1–100 distinct `personIds`. Frey validates the IDs, then calls
Mimir's existing player registration RPC for each person, so Mimir's event rules
still apply. A failure partway through a batch leaves preceding changes in place.

We accept any help with developing, testing and improving our system, so please feel free to create issues or send
pull requests for missing functionality.

### Common-lobby online ranks

As of the gaming-profile cutover, **Mimir owns current common-lobby rank and RP**.
Apply `20261129-ratings-to-mimir` before deploying the new Mimir/Njord clients.
Internal `ClaimGamingAccounts` locks and freezes legacy rank/RP, allowing Mimir
to initialize a player exactly once while preserving thousandth-point precision.
Legacy `RecordOnlineSession` rejects new rating changes for claimed players;
existing receipt retries still work. `RecordGamingCoins` settles coins only using
the existing idempotent receipt ledger. Identity, wallet, tickets and character
ownership stay in Frey. `GetOnlineAccount`/`GetOnlineRatings` contain the legacy
rating snapshot; current clients use Mimir's `GetGamingRatings` instead.

Internal `CreditGamingAchievement` awards exactly 2,000 coins after Mimir verifies
the caller's unlock. Migration `20261221-achievement-rewards` adds a durable
`online_achievement_reward` receipt keyed by player and achievement. The receipt
and wallet update share a transaction and the existing wallet row lock, making
retries and concurrent claims safe without interfering with purchases or gifts.

The original rating rules below are now shared in `Common/gaming/rating.ts`.

`GetOnlineRatings` reads persistent ratings; existing and new people default to
Novice with zero points. `RecordOnlineSession` requires the existing nonempty
`INTERNAL_QUERY_SECRET` header from Njord and rejects event games and AI IDs.
Apply migration `20261123-online-ratings` before deploying this API.

Ratings live in PostgreSQL's `online_rating` table, separate from profile caches.
The integer `points` column stores thousandths of a rating point; API values are
rating points. All four updates and an immutable session receipt commit in one
transaction. Session IDs deduplicate retries; conflicting reuse is rejected.
Rows are locked in person-ID order to serialize simultaneous completions.
Rank is stored separately because promotion and demotion have different thresholds.

The change is `(final score - starting score + place bonus) / 1000`, using the
rank before the session's update. Ties follow initial seat order.

| Rank        | Promote at | Demote below | 1st   | 2nd  | 3rd    | 4th    |
| ----------- | ---------- | ------------ | ----- | ---- | ------ | ------ |
| Novice      | 100        | Never        | 15000 | 5000 | 0      | -10000 |
| Rookie      | 450        | Never        | 15000 | 5000 | 0      | -10000 |
| Advanced    | 900        | At 300       | 15000 | 5000 | -5000  | -15000 |
| Expert      | 1500       | 600          | 15000 | 5000 | -10000 | -20000 |
| Master      | 3000       | 1000         | 15000 | 0    | -10000 | -30000 |
| Grandmaster | —          | 2000         | 15000 | 0    | -15000 | -40000 |

Novice losses are nullified. A Rookie below 300 also keeps their current points
on a loss; after reaching 300 their floor is 300. Higher ranks cannot fall below 300. Advanced demotes at 300 inclusive; the other demotion boundaries are strict.
An update crosses every applicable rank threshold, including large changes.

### Common-lobby coins

Outfit funding uses the additive `20261206-outfit-contributions` migration.
`ContributeOnlineOutfit` permanently assigns a chosen positive amount of gems to
an owned character. Its wallet row lock and per-player request receipt make
concurrent requests and lost-response retries safe. Contributions cannot exceed
the available balance or remaining requirement. Reaching 20 gems automatically
unlocks and equips the outfit; changing outfits never refunds a contribution.
Collection responses expose progress for every character, including existing
unlocks. The older unlock RPC charges only the remaining requirement.

Apply the additive `20261124-online-coins` migration before deploying. The same
`online_rating` row holds the coin balance (default zero) and the last successful
refill timestamp. PostgreSQL persists both independently of Redis. Settlement
updates coins and its receipt in one transaction for completed common-lobby sessions
with at least one registered account. Mimir commits gaming data before asking Frey to settle;
a failed response is retried. Retries never settle either balance twice.

Pool bot seats carry validated, match-local starting balances. Frey calculates their
display-only coin changes in the idempotent session receipt, using the same placement
and score rules, but never creates a person or wallet for them. Real people retain
normal awards; browser guests retain no balance. Explicit AI practice is excluded.

Coins change by `trunc((final score - starting score) / 100) * 5`, with an extra
500 for first place, then the resulting balance is clamped to zero.
`GetOnlineAccount` returns the authenticated player's balance, rank, rating and
refill availability. `RefillOnlineCoins` grants 1,000 only after welcome completion, at zero balance and
at least 24 hours after the last successful refill. Both require the player's
normal credentials; callers cannot select another account. Refill and settlement
share a row lock, preventing concurrent requests from overwriting each other.

Assumptions recorded for review:

- Existing balances remain intact. New players receive their initial 3,000 coins
  and three silver tickets when completing the welcome.
- Historical sessions are not replayed for coins; a retry of an old receipt
  returns its original result without a new award or deduction.
- Incomplete hundreds of score points are ignored toward zero. Normal Mahjong
  scores already use whole hundreds.
- Ties use initial seat order, matching the existing rating standings; exactly
  one player receives the first-place bonus.
- A zero balance does not block matchmaking; no entry fee or minimum balance
  was requested.
- After welcome completion, the first refill is immediately available at zero. The confirmed 24-hour
  cooldown starts only after a successful refill and persists through games,
  reloads and Redis restarts.

### Legend

**Frey** (or Freyr) is a god in Norse mythology associated with sacral kingship and prosperity, with sunshine
and fair weather. See wikipedia for details :)

### Online character tickets and selection

Apply `20261124-online-ticket-characters` after the coin migration. Every account
starts with `female1`, `female2` and zero tickets.
`female1` is selected by default. Ticket counts, owned IDs and the selected ID
persist on `online_rating`. Purchase and draw receipts live in
`online_character_action` and cascade with the account.

`BuyOnlineTicket`, `SpendOnlineTicket` and `SelectOnlineCharacter` require normal
player credentials and operate only on that player. Silver costs 12,000 coins
with a 15% chance of a challenge. Gold costs 18,000 with a 25% chance. Frey
selects uniformly among acquaintances outside the team. A successful invitation
opens a challenge. An unanswered invitation gives one wishing crystal (`gem`).
Once all 18 have joined, spending either ticket grants two wishing crystals
without a random draw. Eidolon never enters the collection catalog.

Apply `20261208-gacha-challenges` before deploying updated Frey, Njord and Skadi.
The challenge table links to ticket receipts, permits one unacknowledged challenge
per person, and binds an accepted challenge to one unique game ID. Declining an
unstarted offer grants two gems. Only Njord's internal start/finish RPCs can submit
a game result: strictly outscoring the target unlocks the character; a tie, loss or
forfeit grants five gems. Ownership changes only on a win, while selected artwork
stays unchanged. These sessions grant no coins, RP or achievements.

Challenges, receipts and gem rewards share the wallet lock. Repeated start,
finish, decline and acknowledgement requests cannot grant extra rewards. Pending
offers and unacknowledged results are returned with the collection after reload.
Finish or decline and acknowledge the current challenge before rolling again.

Coin operations, settlements and inventory changes serialize on the account row.
Player-scoped request IDs make purchases/draws safe to retry, including a lost
success response. Replays return the original draw result and current balances.
`GetOnlineCharacters` returns the catalog of stable IDs, the owner's inventory
and ticket offers. [Skadi](../Skadi/app/i18n/characters.ts) owns the names and stories.
`GetPlayerCharacters` exposes only public selected IDs using the same bounded
lookup policy as online ratings. See [review notes](../docs/reviews/skadi-character-collection.md).

#### Tournament prizes

Apply `20261225-tournament-prizes` before deploying prize delivery. The internal
`DeliverTournamentPrize` RPC keeps a permanent receipt for each event/place and
its original recipient, so retries cannot duplicate a gift, even after inbox
cleanup. Prize messages do not expire until claimed. Their first atomic claim
sets a seven-day deadline; repeated claims and delivery retries never extend it.
The existing expiration cron removes deliveries while preserving those receipts.
