# Dog-trainer-app

SolidJS PWA powered by Vite and the shared components from the `library` package. Routing is handled by
`@tanstack/solid-router`, lightweight state is managed with Solid signals/stores, and internationalization uses
`i18next` + `i18next-http-backend`.

## Stack and configuration

- Build and dev server: Vite + SolidStart. Linting is a separate Biome pass (`pnpm lint` at the repo root), not a Vite plugin.
- Aliases: `@` -> `src`, `@lib` -> `../library/src`.
- Pages output: Nitro is configured with the `github-pages` preset and emits the static site into `.output/public`.
- PWA: source in `src/sw.ts`, bundled separately with `vite.sw.config.ts`, and served as generated `static/sw.js`.
  Registration stays in `src/entry-client.tsx`. `VITE_APP_BASE_PATH` is used as the base for routes and service
  worker registration.
- API: Language headers are updated based on the active locale.
- i18n: `i18next` with `i18next-http-backend` and language detector, loading strings from `static/locales/{{lng}}`.

## Offline model

- Offline support is only fully enabled for authenticated users.
- After a successful login, `src/routes/auth/callback.tsx` waits for two things before redirecting:
  - the authenticated `user` query is fetched and persisted
  - the service worker warms the offline bundle
- The offline bundle is not based on visited pages. It is generated from the final static artifact in
  `.output/public/offline-preload-manifest.json`, so it includes the built lazy chunks, prerendered HTML routes,
  locales, branding assets, manifest, and other static files needed by the app shell.
- The service worker listens for a `WARM_APP_OFFLINE` message and explicitly fetches and caches every URL from that
  manifest into `app-shell-v1`.
- Anonymous users keep the normal lazy-loading behavior. The aggressive offline warmup is only triggered once the user
  is authenticated.

## Local-first data

- GET-style data reads use `fetchWithOfflineSnapshot()` from
  `src/utils/local_first/query_snapshots/querySnapshotFetch.ts`.
- Query snapshots are stored in IndexedDB through the local-first database.
- The `user` payload is stored as a plain serializable object, not as a method-based view model, so it survives
  persistence and can be restored offline.
- When a request fails, the app falls back to the persisted snapshot if one exists, even if `navigator.onLine`
  does not yet reflect the real network failure.
- Offline mutations are not cached as queries. They are queued and retried through
  `src/utils/local_first/pending_tasks/pendingTasksRunner.ts`.

## Reconnect behavior

- When the browser fires `online`, pending offline mutations are retried.
- Pending offline mutations also register `Background Sync`, so the service worker can retry them after connectivity
  returns even if the app is no longer open.
- Cached TanStack queries are also refetched on reconnect via `setupQueryRefetchOnReconnect()` in
  `src/utils/http/query-client.ts`.
- This reconnect refetch applies to queries, not to mutations. Writes continue to go through the pending-task queue.
- Manual verification steps for this flow live in `BACKGROUND_SYNC_TESTING.md`.

## Maintenance mode

- The backend can put the API in maintenance. Two operator endpoints, deliberately **outside the OpenAPI
  contract** (not in `static/openapi.yaml`, not mocked by Prism), are called by hand through `rawRequest` in
  `src/services/maintenance/maintenance.ts`:
  - `GET /maintenance` (public): `{"on": boolean, "since": <epoch ms> | null}`.
  - `PUT /secured/admin/maintenance` `{"on": boolean}`: support account only (403 otherwise).
- While it is on, every API call from anyone but the support account answers `503 {"error": "maintenance"}`
  (login, refresh and logout keep working).
- Detection, state in `src/stores/maintenance/maintenance.ts`:
  - at startup `setupMaintenanceWatch()` (mounted in `src/app.tsx`) asks `GET /maintenance`; a failure (no endpoint,
    no network) leaves the current state alone;
  - `rawRequest` in `src/utils/http/client.ts` is the single hook for API traffic: a 503 with
    `error: "maintenance"` switches the store on and throws `MaintenanceError` (an `HttpRequestError` with
    status 503, so queued offline writes stay queued as transient);
  - while it is on, `GET /maintenance` is rechecked every 30 s; when it goes off the profile is fetched again
    and every query is invalidated, so the app comes back by itself.
- What is rendered (`resolveMaintenanceView`, used by `MaintenanceGate` in `AppShell` and by `AppLayout`):
  - the support account (`SUPPORT_ACCOUNT_EMAIL`, compared with the logged-in user's `email`; the only place
    it is written) uses the app normally, with `MaintenanceBanner` at the top and its **Restore** button
    (`PUT … {"on": false}`, disabled and labelled "Restoring…" while it runs, error shown next to it);
  - everyone else gets the full-page `MaintenanceScreen`, which keeps a login button; the OAuth return (`/`
    with `?code=`) and `/auth/callback` are never blocked, so the support account can sign in;
  - while the session is still loading nothing is rendered, so the support account never sees the screen flash.
- Playwright pins `GET /maintenance` to off in `playwright/utils/defaultApiResponses.ts`.

## Environments and startup

1. Install dependencies at the workspace root (`pnpm install`).
2. Start in standalone (mock) mode with:
    - `pnpm run start:standalone` (builds `static/sw.js`, downloads the standalone OAS into `static/openapi.yaml`,
      starts Prism at `http://127.0.0.1:4010`, and starts Vite at `http://127.0.0.1:3000`).
3. Start in integrated mode with:
    - `pnpm run dev` or `pnpm run start:integrated`.
4. Service worker builds:
    - `pnpm run build:sw` builds `static/sw.js` with `--mode ${CI_BUILD_ENV:-production}`.
    - `pnpm run build:sw:develop` builds `static/sw.js` in standalone mode for local dev flows.
5. App build and preview:
    - `pnpm run build`
    - `pnpm run preview`
    - `pnpm run preview` serves `.output/public` using `npx serve .output/public -l 5173`
6. Mock server only:
    - `pnpm run prepare:standalone-oas && pnpm run mock-server`
7. CI web server mode:
    - `pnpm run start:standalone:prepared` expects `static/openapi.yaml` to already exist and does not download it
      again.
8. GitHub Pages artifact build: `bash ./ci-scripts/pages.sh`.

## Testing

- Unit coverage: `pnpm run test:unit:coverage`.
  Coverage uses the Vitest `v8` provider. Reports include `ui/app` files plus any `ui/library` components that are
  actually executed from app tests. This is intentional so shared UI exercised through the app is accounted for without
  forcing coverage over the whole library package.
- Background Sync:
  - See `BACKGROUND_SYNC_TESTING.md` for the unit-test scope plus the Chrome/Chromium manual verification flow.
- E2E (Playwright, Chromium):
    - `pnpm run test:e2e:coverage` runs the Playwright suite against standalone mode.
    - Playwright starts `pnpm run start:standalone` locally and `pnpm run start:standalone:prepared` in CI.
    - Coverage is generated via `monocart-coverage-reports` into `.reports/test/e2e/coverage`.
    - Reports:
        - JUnit: `.reports/test/e2e/junit.xml`
        - Sonar: `.reports/sonar/e2e/sonar.xml`
        - Playwright artifacts: `.reports/test/e2e/playwright`

## Additional notes

- The app runs as a static SPA with a browser router and a configurable base path for GitHub Pages style deployments.
- The current prerender seed is intentionally minimal (`/` and `/404.html`); client-side routing handles the rest.
- The service worker claims clients immediately, clears stale caches on activation, listens to `notificationclick`
  events, applies runtime caching for app shell assets, and can warm the full offline bundle after login.
- On mobile-oriented edit screens, do not autosave on every keystroke. Commit changes when the interaction ends
  (`blur`, date field blur, or select change) so focused fields do not lose the keyboard while the user is typing.
- For offline verification, do not use `vite preview`. Use the built artifact in `.output/public` via
  `pnpm run preview`, complete the login flow, wait for the redirect to finish, verify IndexedDB and Cache Storage,
  and only then switch DevTools to offline mode.
