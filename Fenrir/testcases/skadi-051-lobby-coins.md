# SKADI-051: Common-lobby coins and account

Run `./run task Fenrir run skadi-coins.spec.ts --project=chromium --workers=1 --retries=0`.

The authenticated home menu starts with 3,000 persistent coins, Novice rank and
zero rating points. Its coin artwork loads, and reloading preserves the account.
Controlled API responses exercise zero-balance refill, request failure and retry,
success, cooldown and automatic refresh at expiry. Screenshots capture the normal,
zero-balance and cooldown layouts. An initial load failure offers retry.
The same account row remains across home, event lists and lobby chat pages.
Smaller landscape windows use the same layout; portrait view requires rotation.

Frey's integration tests enforce authentication, zero balance, exact 24-hour
cooldown, concurrent request exclusion and database persistence. SKADI-048 uses
the real engine and Njord-to-Frey completion path to check rating and coin
settlement for every player in a completed four-human common-lobby session.
