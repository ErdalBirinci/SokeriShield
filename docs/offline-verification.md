# Offline verification

**Status: local production check performed; real-device and airplane-mode testing still
required.**

The service worker and offline shell have been checked in a desktop Chromium browser by
serving `dist/`, confirming the worker is activated and controlling the page, stopping the
server, reloading, and running an assessment. That is not the same as airplane mode on a real
phone or tablet. iOS and Android installation, storage eviction, update-after-install and
lock-screen behavior remain unverified.

## What is being verified

1. The production build emits a service worker and a precache manifest.
2. The worker installs, activates and controls the page (not just "registered").
3. The app shell, JS, CSS, fonts, manifest and icons are in the cache.
4. With the origin server stopped, a reload still renders the app.
5. The cached rule engine can generate a plan offline.
6. The page reports that the navigation was served by the service worker.

## Prerequisites

- Node 20+ and npm.
- Chromium/Chrome (or another browser with service-worker devtools).
- A free local port. The preview default is `4173`; Vite may choose another if it is occupied.
- Do not stop unrelated processes. Record the PID of the preview you start.

## Procedure

### 1. Build and run the existing checks

```bash
npm ci
npm run check
npm test
npm run build
```

Expected: TypeScript passes, the rule tests pass, and `dist/sw.js` plus
`dist/manifest.webmanifest` are generated. The build log reports the precache entry count.

### 2. Serve the production build

```bash
npm run preview -- --host 127.0.0.1 --port 4173
```

If the port is occupied, Vite prints the actual URL (for example `http://127.0.0.1:4175/`).
Use that URL. If you need a specific free port:

```bash
npx vite preview --host 127.0.0.1 --port 4180
```

Record the server PID from the terminal/process manager. Never use a broad `pkill -f` pattern;
it can kill the agent or unrelated processes.

### 3. Open the production URL

Open the exact URL in the browser. Use a fresh tab/profile if an older service worker from a
different port could interfere. Different ports have different scopes, so use the URL that
matches the server.

### 4. Verify the service worker is active and controlling

In DevTools → Application → Service Workers, or in the console:

```js
(async () => {
  const registration = await navigator.serviceWorker.ready;
  return {
    activeState: registration.active?.state,
    controller: Boolean(navigator.serviceWorker.controller),
    scope: registration.scope,
    scriptURL: registration.active?.scriptURL,
    caches: await caches.keys(),
  };
})();
```

Expected:

- `activeState` is `"activated"`;
- `controller` is `true` (reload once if the first load only registered it);
- `scope` matches the origin and port;
- `scriptURL` ends in `/sw.js`;
- at least one `workbox-precache-v2-...` cache exists.

### 5. Verify the cached shell and assets

```js
(async () => {
  const key = (await caches.keys()).find((name) => name.startsWith('workbox-precache'));
  const requests = await (await caches.open(key)).keys();
  return requests.map((request) => request.url).sort();
})();
```

The list should include `index.html`, the built JS and CSS, the Workbox window chunk, the
fonts, the manifest and the icons. It is normal for URLs to carry `__WB_REVISION__` query
strings.

### 6. Stop only the preview server

Find the listener and stop that PID. On Windows:

```bat
netstat -ano | findstr :4173
taskkill /PID <PID> /T /F
```

On macOS/Linux:

```bash
lsof -nP -iTCP:4173 -sTCP:LISTEN
kill <PID>
```

Verify the origin is actually down:

```bash
curl -sS --max-time 3 -o /dev/null -w "%{http_code}\n" http://127.0.0.1:4173/
```

Expected: a connection failure (curl exit 7), not HTTP 200. If you get 200, another process is
serving that port; do not assume the test is valid.

### 7. Reload with the server down

Reload the page. The Workbox navigation fallback should serve `index.html` from the precache.
Check:

```js
(() => {
  const navigation = performance.getEntriesByType('navigation')[0];
  return {
    controller: Boolean(navigator.serviceWorker.controller),
    workerStart: navigation?.workerStart ?? null,
    title: document.title,
    rootHasContent: Boolean(document.querySelector('#root')?.children.length),
  };
})();
```

Expected: `controller: true`, `workerStart > 0`, the title is present and the root has content.
A positive `workerStart` means the navigation was handled by the service worker. A plain
browser memory cache hit would not prove the worker path.

### 8. Run a full assessment offline

With the server still down:

1. Open **Check** (`#/assess`).
2. Enter: weight `30`, TDD `25`, ISF `3`, injections (MDI), TDD basis.
3. Glucose `15` mmol/L, blood ketones `0.8` mmol/L, last rapid-acting dose `180` minutes ago.
4. Complete the review/read-back and calculate.

Expected: a plan with a supplemental dose of **1.50–2.50 U** (mild ketones 5–10% of 25 U;
MDI rounds 1.25 U up to 1.50 U), a recheck time and the safety/action panels. This proves the
cached JavaScript and the deterministic rule engine execute without the server.

### 9. Clean up

Clear the test profile and logs from Settings (or clear site data for the origin), then stop
any remaining preview process. Do not leave a test server running.

## Latest local result (2026-12-05, desktop Chromium)

- Preview ran on `http://127.0.0.1:4210/` because 4173/4174/4180/4190 were occupied.
- Build: `dist/assets/index-DERkTmbY.js` and `dist/assets/index-Dtt0z5Lo.css`; the Workbox
  build reported 30 precache entries and `Rule engine v1.1.0`.
- Service worker: `activated`, `controller: true`, scope `http://127.0.0.1:4210/`,
  script `http://127.0.0.1:4210/sw.js`, no waiting worker on first load.
- Cache: one `workbox-precache-v2-http://127.0.0.1:4210/` cache with 24 requests, including
  `index.html`, the built JS/CSS, fonts, manifest and icons.
- The preview process was stopped and the port confirmed closed (`curl` exit 7).
- Reload with the server down: page rendered, `workerStart: 1.5`, `controller: true`.
- Offline assessment: weight 30, TDD 25, ISF 3, glucose 15, ketones 0.8, last dose 181 min →
  read-back showed the time and `1.50–2.50 U`, with two-decimal arithmetic and Rule engine
  v1.1.0; no console errors.
- The offline result layout had no horizontal overflow at a 390 px viewport.
- The print stylesheet hides the on-screen result grid and shows the `care-plan-print` block; a
  physical print/PDF check on a real device is still required.
- Test data was cleared afterwards.

This is a local desktop result, not a real-device result.

## Troubleshooting

| Symptom | Likely cause | Action |
| --- | --- | --- |
| `navigator.serviceWorker.ready` never resolves | Not a secure context, worker failed to register, or wrong origin | Use `localhost`/`127.0.0.1` or HTTPS; check Application → Service Workers for errors |
| Worker is `waiting`, not `activated` | An older worker holds the page | Close other tabs for the origin; reload; use the browser's "Update on reload" only for diagnosis |
| `controller` is false after first load | First load registers; control starts on the next navigation | Reload once and re-check |
| Page fails after server stop | Asset missing from precache, wrong navigation fallback, or wrong origin | Check the cache list; verify `navigateFallback: 'index.html'`; check the console |
| Reload still works but `workerStart` is 0 | The page came from HTTP/browser cache rather than the worker | Clear memory cache, confirm the server is down, reload, re-check |
| `curl` still returns 200 | A different process owns the port | Find its PID; stop only your preview or use a different port |
| Fonts look wrong offline | Fonts not matched by `globPatterns` | Verify `.woff2` is precached; rebuild |
| App opens but a route is blank | Hash routing or navigation fallback issue | Open the root URL first; verify `index.html` is precached |

## Real-device checklist (still required)

For each of iOS Safari and Android Chrome:

- [ ] Install from the browser's "Add to Home Screen" flow.
- [ ] Launch from the home screen and confirm standalone display.
- [ ] Load once online, then enable airplane mode.
- [ ] Force-close and relaunch offline; confirm the app shell loads.
- [ ] Run an assessment offline and confirm the expected dose/plan.
- [ ] Confirm fonts, icons and manifest look correct.
- [ ] Confirm localStorage data survives a force-close and a device restart.
- [ ] Confirm browser storage eviction behavior / persistent-storage prompt.
- [ ] Deploy an update, relaunch, and confirm the new version loads without breaking an
  in-progress check.
- [ ] Test print/share/copy behavior on the device.
- [ ] Record OS/browser versions and any failures.

Do not mark the app "offline verified" for release based only on the desktop procedure above.
