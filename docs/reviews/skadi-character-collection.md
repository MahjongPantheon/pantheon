# Character tickets and collection — review notes

Implemented on 24 November 2026. The two requested parts are separate commits:
(1) persistent tickets, draws, selection, icons and gameplay integration;
(2) server-owned names and histories with character information controls.

The [Mahjong Academy setting](../../.codex/knowledge_base/Skadi_Little_Sparrow.md)
describes Little Sparrow, the team and its lucky tickets.

## Product assumptions

- Every existing and new account owns female1 and female2. The initial selection
  is female1. The 16 remaining acquaintances are equally likely conditional
  on a successful draw; the bot is excluded from both ownership and selection.
- Silver tickets cost 12,000 coins and offer a challenge on 15 of 100 equally likely
  values; gold tickets cost 18,000 coins and offer one on 25. Each attempt is independent.
  While the team is growing, a successful invitation offers a new acquaintance’s
  challenge. An unanswered invitation gives one wishing crystal.
  There is no pity counter, duplicate character, refund or automatic draw.
- A challenge is a common-lobby-rules session with tonpuusen enabled, the target
  character and two Eidolons. The human must score strictly higher than the target;
  placing first is unnecessary. Winning grants ownership without changing selection.
  Declining before starting grants two gems; a loss, tie or forfeit grants five.
  No coins, RP, ratings or achievements are awarded for these sessions.
- Disconnects pause play for ten minutes. Reconnecting resumes remaining decision
  time; explicit leaving or an expired grace period forfeits. Offers and reward
  screens persist until resolved and acknowledged, and block further rolls.
- A purchase buys exactly one ticket. A draw spends exactly one ticket and never
  spends coins. A successful draw does not automatically change the selection.
- Once all 18 characters are on the team, each silver or gold ticket used gives
  two wishing crystals. The player still chooses when to buy and use tickets.
- Each teammate has a bond outfit costing 20 wishing crystals. Unlocking equips
  it immediately. Outfit choices are saved separately for each character, and
  switching between unlocked outfits is free. The bot has no unlockable outfit.
- The team screen shows the crystal balance and each teammate’s outfit progress.
  The button below the story contributes one crystal or switches unlocked outfits.
- Spending a ticket opens a fullscreen animated character or gem reveal with a
  Go back button at the bottom. Reduced-motion preferences disable the animation.
- Collection, selected character and tickets belong to the account across all
  lobbies. Coins retain their existing common-lobby earning and refill rules.
- All cosmetic choices are fetched from Frey at match assignment/reconnect. The
  chosen character and outfit drive table avatars, declarations, winner and results
  views for all players. Spectator/replay profiles carry the same artwork identity.
  Existing uploaded Pantheon profile avatars are not modified. Profile avatars
  remain a fallback for legacy profiles without an explicit character choice.
- Display names and histories are fictional editorial content in Frey, not account
  settings. Stable femaleN/maleN asset IDs and filenames are retained so cosmetic
  ownership does not depend on later changes to a display name.

## Persistence and retries

Apply the additive Frey migration `20261124-online-ticket-characters` before
starting the updated services. It extends `online_rating` with ticket counts,
owned IDs and selected ID, and adds `online_character_action` receipts. Existing
rows get the same defaults as accounts created later. No service ports change.

The additive `20261130-character-outfits` migration adds zero gems and empty
unlocked/active bond outfit lists to every account. It also records the gem reward
on ticket receipts. Historical missed draws remain at zero gems when retried;
new unanswered invitations grant one crystal. The full-team conversion also
stores its original amount, so older receipts keep their original payouts.

`20261208-gacha-challenges` adds persistent offers, accepted-game bindings, results
and acknowledgement, linked to the original ticket receipt. A partial unique
index permits one unresolved/unacknowledged challenge per player. Internal-only
start/finish RPCs validate the owner and game; every reward shares the wallet lock.
Njord retains a reward outbox and expiring owner leases so interrupted processes
cannot leave the collection permanently blocked by a playing challenge.

Purchases, draws, selection, refills and game settlement use the same account row
lock. Purchases/draws carry a player-scoped request ID; retries return the original
draw outcome and gem reward with the current account state and do not charge or
draw again. Outfit unlocks share this lock and charge only if not already owned;
selection requests specify the desired outfit explicitly, making retries safe.
Conflicting reuse of an ID is rejected. Authentication never accepts a target
account ID from a ticket or selection request. Public character lookups expose
only selected IDs and the equipped outfit, not another player's collection,
currency or tickets.

The browser saves an unresolved request in per-account session storage and offers
an explicit retry, including after a reload. Network errors never auto-repeat a
draw. Receipts are retained for the account's lifetime; account deletion removes
its receipts. No history retention limit is introduced in this first version.

## Review choices

- Uniform selection among missing characters is retained with gem rewards.
- Names and stories can be edited in Skadi without changing
  owned IDs, saved selections or client artwork mappings.

## Names and histories

All 18 full-body pictures were reviewed for the second part. The starter pair is
Haruka Saeki (female1, Academy student and café cashier) and Midori Hayase
(female2, bicycle courier in Eastern Harbour). Liora Asterveil,
Seraphine Vesper and Eirlys Snowfeather use fantasy names that match their magical,
armored and winter-feather artwork. Other supernatural characters retain Japanese
shrine and spirit themes. These are fictional stories imagined for the artwork.

[Frey’s catalog](../../Frey/app/models/onlineCharacterCatalog.ts) supplies stable
character IDs through `GetOnlineCharacters`. Skadi looks up the
[name and story](../../Skadi/app/i18n/characters.ts) by ID and falls back to the
English text for any missing translation. Clicking a teammate’s avatar shows their portrait and story.
The tick selects who plays for you. Browsing leaves the selection unchanged.

## Validation

Gems and outfits (30 November 2026): the additive migration was applied to both
development and test databases. Root `./run lint` passed, with final focused
Frey/Skadi/Njord/Fenrir lint, format and type checks passing after the final edits.
`./run test Frey Skadi Njord` passed 266, 484 and 419 tests respectively, and
`./run task Skadi build` passed. Chromium checks cover real ticket rewards and
20-gem unlocks, reload persistence, public outfit visibility, both fullscreen
reveals, small landscape layouts, avatar card hover painting, and bond artwork
in gameplay avatars, declarations and winner portraits. The hover check compares
each card's own pixels, since current avatar artwork can reach the card edge.

Earlier character-collection validation:

- `./run lint` passed across all services; focused Frey, Skadi and Fenrir checks
  also passed after the biography UI was added.
- `./run test` passed all 12 registered service suites, including 245 Frey tests
  and 227 Skadi tests. Existing skipped Mimir cases remain skipped.
- `./run task Skadi build` passed. All 19 avatar assets (18 humans plus the bot)
  are present, and the biographies are absent from the client JavaScript bundles.
- Real-service SKADI-058 covers purchases, coin deductions, spending, reloads,
  selection persistence and mobile controls. SKADI-059 covers both outcomes and
  replay after a completed request loses its response. SKADI-060 covers biography
  controls and server-supplied content at desktop and mobile sizes. The existing
  coin/refill case also passes.
- Scene cases SKADI-057/038 pass: a late profile selection updates real table,
  declaration and winner artwork, while bot artwork remains unchanged.
