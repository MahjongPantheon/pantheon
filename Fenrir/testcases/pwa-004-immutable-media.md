# PWA-004: Immutable media cache

Run `bash Skadi/tests/pwa.sh` with the development stack. This case uses the real production
service worker through the existing secure loopback proxy. The proxy also serves small fixture
bodies under content-hashed media filenames, with a 1970 Date header and HTTP `no-store` to
ensure the HTTP cache cannot hide a service-worker miss.

1. Install the app and wait for service-worker control. Fetch representative AVIF, PNG, SVG,
   GLB, MP3, WAV, WOFF2 and WebM URLs plus 270 other images. All bodies match their fixture
   bytes, and every URL enters Cache Storage despite exceeding the former 256-entry limit.
2. Change the server bytes behind an existing filename, then fetch all URLs again. The original
   cached bytes return without further upstream requests. A query parameter also reuses them.
3. Request an image with changed contents and a new filename hash. Only this URL downloads.
4. Go offline and reload the app. All original and updated media bodies remain available.
   An MP3 byte-range request returns status 206 with the exact requested bytes and Content-Range.

The static bundle uses content-hashed Vite asset filenames. Application-only changes
preserve media URLs; updated asset bytes receive a new filename and cache entry.

This policy applies to bundled media. App-shell precaching and runtime configuration updates
retain their separate policies. Browser storage eviction or explicit user clearing can remove caches.
