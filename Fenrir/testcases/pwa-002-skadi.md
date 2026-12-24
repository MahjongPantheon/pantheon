# PWA-002: Skadi installation and cached startup

Run `bash Skadi/tests/pwa.sh` from the repository root with the development stack and Fenrir running.
The script builds Skadi and starts a disposable preview on an OS-assigned internal port, then stops it after the browser check. A loopback proxy in Fenrir provides a secure browser context without HTTPS or published ports.

The browser bridge forwards real Socket.IO polling requests using the configured Pantheon origin, then allows the loopback response origin. This accommodates Njord's development CORS policy without changing its server configuration or mocking game responses.

1. Open the production build. Login appears after graphics finish loading.
2. Verify the standalone manifest and both icon sizes, and check Chromium reports no installability errors.
3. Wait for the service worker to activate. The café and all 37 small avatar cards are cached. Full portraits, models and audio remain unloaded until needed.
4. Go offline and reload. The service worker serves the app and login artwork appears.
5. Return online, install real Frey fixture credentials for the loopback cookie domain, and start AI practice. The ready-to-play greeting appears using production GLB assets, without uncaught page errors.

PWA-003 repeats installation with Zen enabled before navigation. The initial HTML reflects Zen,
login opens, and neither app requests nor service-worker installation fetch any AVIF backgrounds
or avatars. No AVIF images enter Cache Storage. Offline reload still opens login and dismisses
the bootstrap indicator.

The cached shell opens offline. The native Forseti form and gameplay use online services. The loopback PWA fixture cannot share Pantheon domain cookies; real iframe login is covered by the account browser tests.
