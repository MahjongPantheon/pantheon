# SKADI-116: Shop Settings remains reachable beside Mail

## Purpose

Regression coverage for T09: shop navigation must retain both the Settings gear
and Mail envelope, with separate visible hit targets.

## Run

```sh
./run task Fenrir run skadi-shop-settings.spec.ts --project=chromium-isolated --no-deps --workers=1 --retries=0
```

## Steps and expected results

1. Open the shop at desktop 1280×768 in English and landscape 568×320 in Russian.
2. Visit all five shop categories. Header controls fit inside the canvas without
   overlaps; the Settings gear sits to the right of Mail.
3. Open and close Settings from each category. The shop remains on its selected tab.
4. Set the preview balance to zero. The added coin-refill button, balances, Mail,
   Settings and Back still fit without overlaps.
5. Open Mail from the shop header. Mail loads and Settings remains available.

The preview supplies shop data; input and drawing use the actual native client.
