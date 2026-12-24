# UI-006: Optional online-game rollout

An ordinary administrator signs in using Frey and Forseti. The fixture explicitly
disables the initial opt-in, including on opted-in development stacks. Their
profile has no Pantheon nickname field and event creation offers exactly the
existing local, online and tournament choices. A late public runtime configuration
enables the additional game/tournament choices and their rules controls without
reloading the page. A subsequent false configuration restores the legacy choices.
The flow uses no game server, game client or private game helpers.

Run `./run task Fenrir run addon-rollout.spec.ts --project=chromium --workers=1 --retries=0`.
