# SKADI-113: Chrome mobile Mail survives landscape selection and rotation

## Purpose

Check T04's reported sequence: choose landscape on a phone, open Mail and select
a message. The message should remain visible without returning to the orientation
prompt. The issue has not reproduced in the automated Chrome checks.

## Scope and preconditions

Development Skadi, Forseti, Frey and Fenrir containers. Run:

```sh
./run task Fenrir run skadi-mobile-mail.spec.ts --project=chromium-isolated --no-deps --workers=1 --retries=0
```

The tests use Chromium's phone (812×375) and tablet (1280×800) emulation with
touch input, the real fullscreen API, native Forseti authentication and Skadi
navigation. Mail responses are isolated protobuf fixtures with formatted text,
an image and a gift; reading a fixture sends the actual OpenOnlineMessage request.
CDP supplies device rotation because headless Chromium cannot turn a physical
screen. This does not verify Android's hardware orientation lock or other engines.

## Steps and expected results

1. Sign in, then rotate to portrait; repeat with sign-in after the next step.
2. Tap **Use landscape**, then rotate to landscape. Fullscreen is active and
   the orientation prompt disappears. Finish signing in where needed.
3. Tap **Mail**, then the message preview. Its body and image become visible;
   the screen stays in Mail, fullscreen stays active and the prompt stays absent.
4. Return home and reopen Mail and the message. The cached body remains readable
   without another OpenOnlineMessage request.
5. Rotate to portrait and back while reading. The prompt appears only in portrait,
   and landscape restores the selected message.
6. Confirm the original WebGL canvas survives, no context loss occurs and no
   JavaScript errors were raised.

## Implementation

[skadi-mobile-mail.spec.ts](../tests/skadi-mobile-mail.spec.ts) runs all four
device and authentication-order combinations. No application behavior change was
needed to pass the reproduced Chrome sequence.
