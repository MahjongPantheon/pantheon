## Forseti: user and ratings control panel

![Forseti](app/forsetiico.png?raw=true 'Forseti')

**Forseti** provides control panel for user profiles and mahjong sessions and events.

Features:

- Allows user profile management with General information and Nicknames tabs
- With the optional add-on enabled, profiles include a separate **Little Sparrow nickname** for online games and chat.
  Nicknames contain at most 12 Unicode characters and are unique regardless of
  case. Leaving this field empty displays **NoName**. Users can edit their own
  nickname; superadmins can also set it when creating or editing an account.
- Allows starting a tournament session with random or manual seating
- Allows players' registration.
- Allows additional penalties for players.
- Shows current state of tournament tables and recently added rounds.
- Online tournaments show an unfinished-session count and compact player, round
  and honba rows in Manage games, refreshed every five seconds.
- Allows cancellation of round results, recently added through [Tyr](https://github.com/MahjongPantheon/pantheon/tree/master/Tyr).

### Technologies of Forseti

With the optional add-on enabled, superadmins have a **Messages** page alongside
system statistics. It sends system notifications to existing Skadi accounts,
supports basic formatting and image URLs with a live preview, attaches coins,
gems and silver/gold tickets, and lists sent broadcasts with recipient counts.
Expiration defaults to **No expiration**. Superadmins can choose 1, 3, 7, 15
or 30 days from sending. The sent history keeps each message and shows its
deadline even after it leaves players' inboxes.
Players claim all attached resources together in Skadi. Ambiguous send failures
retain the submitted request for a safe retry. The Frey API enforces superadmin
access independently of the page and menu guards.

- Forseti is a single-page application (SPA).
- Written in TypeScript and React 19.
- Uses Mantine UI v9 with package stylesheets and CSS Modules.
- System statistics use `react-chartjs-2` and Chart.js with stacked series and theme-aware colors.
- `app/components/NumberInput.tsx` preserves numeric form values and integer precision while allowing intermediate editing states.
- Event settings use uncontrolled form inputs with field subscriptions so typing does not rerender hidden tabs. Programmatic updates use keyed inputs, and the timezone search limits rendered results. Editing a saved form clears its success indicator and immediately enables saving the new changes.
- Settings tabs use `keepMountedMode="display-none"` so validation can find and focus invalid fields across tabs.
- Theme preferences retain the shared `day`/`night` cookies and separate dimmed palette.

### Annual reports

Superadmins have an **Annual report** page at `/annual-report`, independent of
the optional online add-on. Select one to ten calendar years to compare event,
tournament, online-event, completed-game and round-outcome totals. The page shows
the percentage change between the last two years and provides copyable text in
the current interface language, including Russian.

Years use UTC. Events use their saved start date, falling back to their first
started game; undated events are counted separately and excluded. Finished event
games and all their rounds belong to the game's completion year. Multiple ron
counts as one round. Unfinished and cancelled games are excluded. Recorded Little
Sparrow common-lobby, friendly and practice games appear in a separate line;
their round outcomes are unavailable in this database. The current year stops at
the report's generation time and is marked incomplete.

Account totals and last-30-day activity come from Frey and show their current
timestamp, independently of the selected years. Totals include disabled human
accounts and exclude tournament bot identities. Activity includes only enabled
accounts with a latest login in the displayed 30-day window. Historical account
snapshots cannot be reconstructed from the latest-login field. Both APIs enforce
authenticated superadmin access independently of the page and menu guards.

### Unit tests

Unit test coverage (`./run test forseti` from the repository root) must reach
at least 85% for lines, statements, functions, and branches. Reports are written
to `Forseti/coverage/`.

### Embedded login

Skadi embeds `/profile/login/embedded` on desktop and mobile. This isolated page
starts with five choices: an existing Pantheon account, ordinary Pantheon
registration, an existing passphrase, new passphrase registration, or anonymous
play. Continue opens the selected form, opens ordinary registration in a separate
Forseti tab, or enters the game anonymously. Each form has Back and retains drafts
when returning to the choices. Newly issued phrases keep Back locked until saved.
The passphrase login field uses visible plain text, with capitalization and spell
checking disabled. Email and password retain their existing field types.
The page has a transparent background, square corners, 16px form gaps and
content-sized action buttons. There is no separate anonymous-play button.
There is no application shell, recovery link or privileges query.

Frey owns authentication and username registration through the existing Twirp RPCs.
New code phrases stay in memory until the user confirms saving them; only then are
the usual shared login cookies written. Nonce-bound messages report readiness,
height, registration locks and completion to the referrer-verified embedding origin.
Credentials never enter these messages. Skadi verifies the cookies before opening
the lobby. A loading indicator covers iframe startup until the form and font are
ready. The ordinary `/profile/login` page retains its navigation and recovery link.

### Embedded nickname editor

Skadi's gaming-profile name button and first-visit welcome embed `/profile/nickname/embedded` for
email-confirmed accounts. This isolated page contains one nickname field and a
save button, asking **How do we call you?** It calls Frey's self-only `UpdateOnlineNickname`, preserves the
offline profile name, and shows duplicate-name errors inline for five seconds.
Completion messages contain only the embedding nonce; Skadi verifies the
message source and origin, closes its modal overlay, and reloads the online name.
The development preview disables the form and makes no identity requests.

### Completing code-phrase registration

Skadi's account button opens `/profile/complete` using the existing shared login
cookies. The form starts with empty, required email and password fields. Its
confirmation link uses `/profile/complete/confirm/:code`; Frey updates the existing
person rather than creating or merging accounts. The code phrase works until
confirmation, after which email/password login replaces it. Existing database
emails are rejected. Offline player selectors exclude code-phrase accounts;
online event selectors include them.

### Legend

**Forseti** is the god of justice and reconciliation in Norse mythology. See wikipedia for details :)

### Generated API clients during development

Vite excludes the local `tsclients` package from dependency prebundling. These
protocol clients can change without a lockfile change; serving them as source
avoids reusing a browser-cached codec that silently drops newly added fields.

For games hosted by Njord and Skadi, select **Pantheon online game** as the event
type. Register players as usual. The Online event settings tab contains the
supported gameplay choices; the event itself is its lobby. External platforms
remain under Online event. See [gameplay customization and review assumptions](../docs/reviews/gameplay-customization.md).

**Dora highlights** and **Wait popups** can be disabled independently for each
Pantheon event. Both are enabled by default, including for existing events.
Changes apply to new games and are preserved in broadcasts and saved replays.

Pantheon event settings also contain **Spectator delay (seconds)**, from 0 to 900
seconds, default 300. Changes apply to sessions whose first deal has not yet
started. The common lobby always uses five minutes. Viewing requires sign-in but
does not require event registration. See [spectator behavior and checks](../docs/reviews/spectator-mode.md).

Online-game navigation links, profile fields and event controls default to off behind
`VITE_ENABLE_PANTHEON_ADDON=false`. Embedded authentication, nickname editing,
code-account completion and the superadmin message page remain available by direct
URL so the game can be tested before announcement. See [the rollout guide](../docs/technical/optional-online-addon.md)
for production configuration, late delivery and validation.

Online tournaments can enable **Free participation**. They appear in every signed-in
player's event lobbies until finished. The settings page supplies an invitation URL
using `VITE_SKADI_URL` (the public Skadi origin). **Register all players online in
this lobby** on the Players page snapshots connected participants before seating;
repeat clicks keep one registration per player. Anonymous identities cannot enter.
Then fill spare seats with bots and use the usual seating and ready check.

Superadmins can configure silver/gold tickets, coins and crystals for first,
second and third place on a Pantheon online tournament's settings page. Other
administrators can save unrelated settings but cannot change prize amounts.
Finishing waits for all sessions to be recorded, then freezes the rating-table
order and prizes. Bot placements receive no gifts and do not move the other
places' prizes. Each winner receives one Skadi message, without a deadline until
claimed; claiming credits all resources once and starts a seven-day inbox lifetime.

### Predefined seating examples

Rows within each session assign table numbers in order. The short examples move
player 1 to table 2 in the second session; they do not promise full table or
opponent balancing. With predefined winds, positions within each row specify the
winds. With balanced winds, the seating service uses the players' wind counts.
Changing row order changes table numbers, independently of that wind policy.
