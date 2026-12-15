# Optional online tournaments

The public backend supports online tournaments through the existing event,
registration, random/interval/Swiss seating and session-history interfaces.
The four-player game runtime is supplied by the separate optional add-on.
New Forseti and Sigrun controls remain hidden by default; see
[the rollout guide](../technical/optional-online-addon.md).

Mimir owns durable seating/readiness state and exposes authenticated internal
Twirp methods to the optional game service. Completed games update their planned
session records. Each started game retains the replacement snapshot used when
recording scores, so later roster changes cannot alter its penalties.

Bot replacement uses `replacement_id = -2`; `-1` retains its existing clear
operation. Reusable non-login bot-player accounts can fill the roster to a
multiple of four. Ordinary tournaments retain positive replacement-player IDs.
Replacement scoring uses the existing event rules and its configured score/uma.

Apply Frey's `20261130-tournament-bots` and Mimir's `Migration20261130000000`
migrations before enabling these features. No public service ports change.
Skirnir notifications keep the existing subscription and TEST-event rules.
Live game rounds are submitted through the internal game contract; manual
local-game round submission is rejected for these sessions.

Public tests cover bot accounts, roster filling, replacements, frozen penalties,
planned-session imports, completion retries and frontend controls. Standalone
game runtime and browser tests stay with the optional add-on.
