# HST Quest

<p align="center"><img src="brand/hst-quest-logo-oscuro.svg" alt="HST Quest" width="160" height="160"></p>

**Language:** **English** · [Español](README.es.md)

**Current version: v1.11.11** · [Live demo](https://hstquest.com) ·
[API and Swagger](https://hstquest.com/api/docs) ·
[Changelog](CHANGELOG.md)

A gamified web app for Bryan Haycock's **HST (Hypertrophy-Specific
Training)** method. It turns a 6–8 week hypertrophy cycle into an adventure
with a map, daily missions, XP, levels and medals, without losing the
rigour of the method: loads calculated session by session, automatic
progression between cycles and a mandatory regeneration phase.

A full-stack project end to end — React frontend, Express backend with an
OpenAPI contract, real Google authentication, cloud persistence, Docker,
continuous deployment and a suite of 457 tests with coverage thresholds —
built as a real product in production and a technical showcase.

## Table of contents

- [The HST method](#the-hst-method)
- [What the app does](#what-the-app-does)
- [Stack](#stack)
- [Architecture](#architecture)
- [Technical decisions](#technical-decisions)
- [API](#api)
- [Authentication and hero photo](#authentication-and-hero-photo)
- [Local development](#local-development)
- [Environment variables](#environment-variables)
- [Scripts](#scripts)
- [Tests and coverage](#tests-and-coverage)
- [Security](#security)
- [Deployment](#deployment)
- [Versioning and releases](#versioning-and-releases)
- [Branch flow and contributing](#branch-flow-and-contributing)
- [Project structure](#project-structure)
- [Native SwiftUI iOS app](#native-swiftui-ios-app)
- [Roadmap](#roadmap)
- [Support](#support)
- [Licence](#licence)

## The HST method

HST is a hypertrophy method built around complete cycles, not isolated
sessions:

- **Full-body training 3 times per week**, 1–2 sets per exercise (the app
  lets you choose 1, 2 or 3), increasing the load every session.
- Two-week blocks per rep range: **15, 10 and 5**, with a ladder from 70 %
  to 100 % that culminates in the block maximum (15RM, 10RM and 5RM) in
  the sixth session.
- Optional **negatives** block (weeks 7–8) and a short 10/5 variant.
- The Map shows the real calendar in the path, with dates: training is
  fixed on Monday, Wednesday and Friday, Tuesday and Thursday are rest
  days and Saturday/Sunday is the weekend. Starting mid-week stretches
  the block over the calendar days it needs (start Wednesday: session,
  rest, session, weekend, session…). Rest days and weekends are not
  sessions and give no XP. The next session is **locked until its
  planned day** (local date): sets can't be marked or completed early.
  If the planned day passes without training, the session stays
  available/overdue — it is never lost or skipped. When it is finally
  completed, the calendar recalculates from that session's real
  completion date: the next session is planned on the first
  Monday/Wednesday/Friday leaving at least one calendar rest day
  (Monday → Wednesday; Tuesday → Friday; Wednesday → Friday;
  Thursday → Monday; Friday → Monday; Saturday → Monday;
  Sunday → Wednesday). Completed sessions keep their real historical
  dates; only the future moves. Tuesdays, Thursdays and weekends are
  not strict mandatory rest: Cardio, stretching, light exercise or rest is fine, ideally with no weights.
- **Strategic deconditioning**: 9–14 days of complete rest so the muscle
  regains sensitivity to lighter loads.
- On restart, maximums go up **+2.5 kg for upper body and +5 kg for lower
  body** and the ladder starts again, higher.

## What the app does

- **Public landing** as the first view before the app — "HST without the
  notebook": calculated loads, gamified cycle and Apple Health, a
  notebook-versus-app comparison, the free plan up front and Plus after
  it, with SEO and social metadata. Signed-in users skip it and land
  straight on their mission.
- **Custom 404 page** in Spanish and English: an unknown route shows
  "This set doesn't exist" with the activity rings (15 · 10 · 5) as
  the zero between the two fours, evenly spaced on both sides, a way
  back to the landing and a link to the HST method — never the login.
- **SEO on hstquest.com**: `robots.txt` and `sitemap.xml` point at the
  own domain, canonical and social metadata live there too — sharing the
  link shows a large Open Graph card in the language of the URL
  (Spanish at the root, English at
  [hstquest.com/en](https://hstquest.com/en), generated at
  `https://hstquest.com/og-2027.png` and `og-en-2027.png`) with no trace of the
  Vercel alias — and a
  static public page explains the HST method at
  [hstquest.com/metodo-hst](https://hstquest.com/metodo-hst), linked
  from the landing. Search positioning targets training-method,
  fitness and muscle-building intent (HST method, hypertrophy,
  3-day full-body routine, progressive load, Boost vs Pro) with
  useful content on the landing and method pages — no keyword
  stuffing or doorway pages. The landing HTML ships indexable
  hero-identical prerender markup (scoped critical CSS replicating
  ambient background, header, hero and phone, system font and saved
  theme before first paint: no ghost flash, no layout shift and no
  button-colour side effects) and
  content before JS, unknown URLs return a real static 404 (only
  known SPA routes rewrite to the app, shared routines included),
  login and the app layout load lazily by route with cacheable
  React/MobX/i18n vendor chunks, and a separate editorial page
  linked from the method with a visible card and underline-free links compares classic bodybuilding — Arnold,
  Mr. Olympia and the Arnold Classic — against HST, with no
  affiliation or images. App, login and shared-routine routes
  carry `X-Robots-Tag: noindex`. The site is verified in Google
  Search Console (Bing imported from it); submit
  `https://hstquest.com/sitemap.xml` after content changes.
- **Spanish and English everywhere**: landing, method page, web app and
  the iOS app auto-detect the browser/system language (Spanish by
  default) and offer a manual ES/EN selector that forces the language
  and persists. Web uses i18next with typed semantic keys
  (`src/i18n/locales/{es,en}`); iOS uses native String Catalogs. The
  structure is ready to add Italian next. Web and iOS versions are
  always kept in sync — a test enforces it.
- **Weight unit kg/pounds**: a switch in Settings (web and iOS, also
  in setup) with kg by default and independent of language: English
  does not force pounds, the switch decides. The preference travels
  in the account state and syncs between web and iOS. Internally
  everything stays in canonical kg (HST calculations, plate rounding
  and Apple Health untouched); conversion is presentation and input
  only (1 kg = 2.20462 lb, loads to the nearest half pound). On iOS,
  switching language in Settings applies instantly, without closing
  and reopening the app.
- **Hero and cycle setup**: exercises with their 15RM/10RM/5RM maximums,
  full or short variant, negatives on/off, regeneration days and sets per
  exercise, with a built-in example to get started.
- **Cycle map** with session nodes and "RM bosses" at the end of each block.
- **Mission of the day** with the exact kilos from the ladder and tickable
  sets saved on the server under your account.
- **Gamification**: XP, levels, medals, weekly streak and a celebration
  when you complete each session.
- **"Activity" widget** in the style of Apple Health: three animated rings
  (cycle, week and level/XP) and an animated Week · Cycle · Weight chart,
  calculated from real sessions and records. In real time: every ticked set
  moves the rings instantly by the fraction of the current session (also in
  Mission, compact next to the sets), without waiting to complete the
  session; real XP and level only change on completion, as always.
- **Hero**: level, medals, history and manual body-weight logging with its
  curve; your own hero photo or your Google account photo.
- **3D medals** in enamel and metal, Fitness-award style, on web and iOS:
  twelve in a grid of three per row — Primera misión, Cazajefes, Escalera
  perfecta, En racha, Ciclo completo, Renacido, Semana perfecta (3 sessions
  in a week), Negativas superadas, Tonelaje (10,000 kg moved, accumulated
  across cycles), Archivo vivo (6 progress photos), Nivel 10 and Veterano
  (3 completed cycles) — each with its own shape (circle, shield or
  hexagon) and enamel. Unearned, only the grey outline; when earned, the
  enamel lights up. Tapping an earned one opens it large and it rotates
  with finger or mouse (real 3D on iOS): the medal has a **thin thickness
  with a smooth metallic edge** (no reeding, half of the first thick
  attempt) so it does not look flat edge-on, the shine moves with the
  rotation and, when flipped, the back — in each medal's own shape, circle,
  shield or hexagon — is **metallic grey with engraved lettering**, the
  medal's name and the date it was earned. The date is recorded when it is
  earned (`medals` in the state, permanent across cycles); a medal already
  earned before recording existed is shown without a date, never invented.
  Soft and hard reset delete medals and tonnage with the rest of the
  progress. The large-medal window fits entirely on the phone screen
  without scrolling — medal, name, "Dar la vuelta" (flip) and a glass close
  button in the safe area, above the tab bar — with a halo in its enamel
  colour; on the web it mounts in a portal over `<body>` so no animated
  container anchors it to the page.
- **Full-body progress photos**: on completing each session, the celebration
  offers to take that session's photo (skippable and replaceable); the
  detail of an already completed session in the Map offers the same, to add
  a past session's photo — e.g. after deleting it — or replace it. In Hero
  they mount in a swipeable carousel in chronological order, with the first
  photo fixed at the start and the following ones sliding next to it so you
  always compare against the first, with their cycle, block, session and
  date label; click to enlarge in a viewer with previous/next and delete.
  The before/after comparison comes from the carousel itself with the first
  photo fixed, with no duplicated section. With no photos yet, the section
  shows the same box with an empty frame explaining that at the end of the
  session you can add the end-of-session photo and keep a photographic
  progress archive. Private per account, with the same secured flow as the
  hero photo.
- **Regeneration and continuity**: rest countdown and start of the next
  cycle with increased maximums, keeping progress, XP and medals.
- **Soft reset and hard reset** in Settings, on web and iOS, with a
  confirmation that says what is kept and what is lost. **Soft reset**:
  pristine return to block 1 (cycle 1, session 1) keeping hero, cycle
  configuration, exercises with exact sets and maximums, appearance and
  profile photo; deletes sessions and ticked sets, XP, level, medals,
  streak, body weight and history and progress photos. **Hard reset**: day
  0, also deletes exercises, maximums and configuration and returns to the
  initial setup; the account and profile photo are kept. No in-flight save
  can resurrect deleted progress: before resetting, the coalesced save is
  cancelled and any already travelling is awaited.
- **Account deletion**: Settings on web and iOS carries **Delete my account
  and my data**: only from a button in the resets section at the bottom of
  Settings, never in the account card at the top, where it read as too
  aggressive, with a confirmation dialog
  (type DELETE ACCOUNT, on web and iOS alike) the server deletes the user, quest state,
  hero photo and progress photos (`DELETE /api/account`) and closes the
  session, with no way back. A confirmation email to the account holder
  is prepared (`server/email.ts`): it activates by configuring a
  transactional provider (`RESEND_API_KEY` + `EMAIL_FROM` in Vercel,
  then redeploy: earlier deployments never see new variables);
  until then nothing is sent and deletion never depends on the email.
  A failed or unconfigured send leaves its reason in the server logs.
- **Own Liquid Glass design**: translucent surfaces with blur, specular
  highlights, ambient background, floating navigation, boxes aligned to a
  single margin and light and dark modes.

## Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19 + Vite + TypeScript, own Liquid Glass design |
| State | **MobX** (`mobx` + `mobx-react-lite`): stores per domain, `computed`, `autorun` reactions; own hooks |
| Routing | **React Router** with protected routes and **lazy loading** per page (`React.lazy` + `Suspense`) |
| i18n | **i18next** + **react-i18next** + **i18next-browser-languagedetector** on web; native **String Catalogs** (`.xcstrings`) on iOS |
| Components | **Radix UI** (accessible primitives): Toast, Dialog, Switch, Slider, Label; pure CSS animations |
| Backend | Node + Express + TypeScript, REST with **DTOs validated with Zod 4** |
| API contract | **Swagger / OpenAPI 3** generated from the DTOs; frontend types generated with **openapi-typescript** |
| Auth | Google Identity Services + ID token verification against Google's JWKS; HS256 JWT session in an `httpOnly` cookie |
| Photos | Crop/compression in the browser; **magic bytes** validation and re-encoding to WebP without EXIF with **sharp** (hero 512×512; progress fitted into 1080×1440 without cropping) |
| Persistence | Private **Vercel Blob** in production; JSON file in Docker; memory locally. Swappable repository |
| Tests | **Vitest** + Testing Library + v8 coverage: 457 tests, thresholds ≥ 80 % |
| Deployment | Vercel (static frontend + serverless functions) with continuous deployment from GitHub; single **Docker** image for local or another host |

### Translations: i18n technology and control

Spanish and English across landing, method page, web app and iOS,
with the structure ready for Italian next.

- **Web — i18next**: `i18next` + `react-i18next` +
  `i18next-browser-languagedetector`, configured in `src/i18n/index.ts`.
  Resources live in `src/i18n/locales/{es,en}/{common,landing,app}.ts`
  (namespaces: shared, public landing, signed-in app) with **semantic
  keys typed against the Spanish resource**: a missing or misspelled
  key does not compile, and the parity test fails if a language is
  missing a key or leaves it empty.
- **Detection and manual control**: the detector reads the language
  of the URL first (`/en` is the English landing, the root is
  Spanish), then the saved choice (`localStorage`, key
  `hst-quest-language`) and the browser language, falling back to
  Spanish. The ES/EN selector (landing header and Settings) forces
  the language and persists it between visits; on the landing it
  also navigates to the URL of each language, so sharing shows the
  social card in that language. `document.documentElement.lang`
  follows the active language. The landing and the method page are
  static per language (`/`, `/en`, `/metodo-hst`, `/en/hst-method`)
  with crossed `hreflang` alternates and a bilingual sitemap.
- **iOS — String Catalogs**: native `.xcstrings` catalogs
  (`Localizable.xcstrings`, `InfoPlist.xcstrings`) with Spanish as the
  development language; the system language is auto-detected and
  Settings offers Automatic / Español / English, persisted and applied
  without restarting.
- **Adding a language** (e.g. Italian): create
  `src/i18n/locales/it/{common,landing,app}.ts` with the same typed
  shape, add `it` to `SUPPORTED_LANGUAGES` and `resources` in
  `src/i18n/index.ts`, add the static method page and its `hreflang`,
  and add the `it` localization in the iOS catalogs. Nothing else.

## Architecture

```mermaid
flowchart LR
  subgraph Cliente
    UI[React 19 + MobX + React Router]
  end
  subgraph Servidor
    API[Express + DTOs Zod 4]
    OAS[OpenAPI / Swagger]
    REPO[Repository]
  end
  UI -->|REST tipado, cookie de sesión| API
  API --> REPO
  REPO --> BLOB[(Vercel Blob privado)]
  REPO --> FILE[(Archivo JSON / Docker)]
  API -. genera .-> OAS
  OAS -. codegen de tipos .-> UI
  UI -->|ID token| GOOGLE[Google Identity Services]
  API -->|verifica firma| JWKS[JWKS de Google]
```

The same Express code runs in both environments: on Vercel as serverless
functions (`api/*.ts`, one entry per route) and in Docker/local as a single
server that also serves the compiled frontend. Docker does not run on
Vercel; it is the route for local or any host with Docker.

### State: MobX + hooks

Shared state lives in **MobX stores per domain** (`src/stores/`), injected
with React context and consumed with the typed `useStores()` hook;
components that read observables are wrapped in `observer`.

| Store | What it holds | Derived / reactions |
| --- | --- | --- |
| `AuthStore` | Access configuration, user, initial load | `isAuthenticated`, `googleEnabled` |
| `QuestStore` | Adventure state and synchronisation with the server (350 ms debounce) | `computed`: sessions, blocks, level, streak, medals, current mission, % of cycle |
| `UiStore` | Theme, widget chart, session sheet, celebration | `autorun`: persists preferences in `localStorage`, applies the theme, syncs across tabs |
| `ProgressPhotosStore` | Progress photos per session, shared lazy loading | chronological `sorted`, `photoFor(cycle, session)` |
| `ToastStore` | Floating notifications (Radix Toast only paints) | — |
| `RootStore` | Root: creates the stores and connects them by callbacks (save → toast, 401 → log out) | coordinated `logout()` |

**`useState` vs MobX criterion:** if state is read by several screens,
survives navigation or has derived values others calculate, it goes to a
store. If it is ephemeral and belongs to a single component — the form
draft, the typed weight, the login `busy`, the rings animation — it stays
in `useState`, where it costs the least ceremony.

Own hooks (`src/hooks/`), all genuinely used:
`useMediaQuery`/`useIsMobile`; `useOnlineStatus` with a notice on losing or
regaining connection.

### Routes and lazy loading

| Route | Page | Access |
| --- | --- | --- |
| `/login` | Sign in with Google | Public |
| `/mapa` | Cycle map and Activity widget | Protected |
| `/mision` | Mission of the day | Protected |
| `/heroe` | Level, medals, photo and weight | Protected |
| `/ajustes` | Account, cycle, exercises and version | Protected |
| `/` and anything else | Redirects to `/mapa` | — |

`RequireAuth` redirects to `/login` without a session, keeping the
destination to return after signing in; with a session, `/login` redirects
to `/mapa`. With no quest created, any protected route shows the initial
setup. The four protected pages are imported with `React.lazy`: Vite
generates one chunk per route, downloaded only when visited. The menu is a
reusable component (`NavigationMenu` with `NavLink`); the active state
comes from the current route. On Vercel, `vercel.json` rewrites everything
not starting with `/api/` to `index.html`, so reloading on `/mision` or
sharing the link works without breaking the API or Swagger.

### Contract: DTOs → OpenAPI → frontend types

1. The backend defines the DTOs with **Zod** in `server/dtos.ts` and
   validates every request with them. They are the API's source of truth.
2. `server/openapi.ts` generates the **OpenAPI** specification from those
   same DTOs (`@asteasolutions/zod-to-openapi`); the **Swagger** UI lives
   at `/api/docs` and the specification at `/api/openapi.json`. Both are
   protected in production (signed-in session required) and open in
   Preview/local, automatically by environment (`VERCEL_ENV`, falling
   back to `NODE_ENV` outside Vercel).
3. `npm run generate:api` writes `openapi.json` (versioned) and regenerates
   the frontend TypeScript types in `src/services/api-types.ts` with
   **openapi-typescript**. The client (`src/services/api.ts`) consumes
   generated types: there are no hand-written duplicated DTOs that can
   drift out of sync.

## Technical decisions

- **DTOs as source of truth, not the other way round.** Validation,
  documentation and client types come from a single definition; a contract
  change propagates with one command and the compiler points at what
  breaks.
- **MobX over global state with reducers.** The domain is rich in derived
  values (sessions, level, streak, medals, current mission): `computed`
  keeps them always consistent without recalculating by hand or syncing
  copies. Ephemeral state stays in `useState` by explicit criterion.
- **Radix UI over a closed component library.** Accessible primitives
  without imposing a look: the Liquid Glass is own CSS over proven
  behaviour (focus, keyboard, ARIA), instead of fighting someone else's
  themes.
- **Pure CSS animations, no library.** `translate3d` + opacity with smooth
  easing and `prefers-reduced-motion`. The session sheet centres outside
  `transform` so the entry animation does not override the centring (a real
  bug, fixed and covered by a regression test).
- **Swappable repository.** The `Repository` interface separates endpoints
  from storage: private Blob in production, file in Docker, memory locally
  and Postgres the day volume demands it, without touching the API.
- **Own session after Google.** Google only authenticates; the session is
  an HS256 JWT in an `httpOnly` cookie issued by the backend after
  verifying the ID token against the JWKS. Without a session, the API
  responds `401` and the app only shows the login.
- **Account picker without popup.** `use_fedcm_for_button` + `itp_support`:
  in desktop Chrome the picker is shown by the browser (FedCM) and does not
  depend on a popup surviving the blocker; where FedCM does not exist it
  falls back to the classic flow, and an `error_callback` warns with a toast
  if it still fails, instead of silence.
- **The photo is never stored as-is.** The client crops and compresses; the
  server does not trust extension or Content-Type (magic bytes), limits
  size and megapixels, and re-encodes with sharp discarding EXIF and GPS.
  What is stored is always a server-generated WebP, private per account and
  with no public URL: 512×512 square for the hero and fitted into 1080×1440
  without cropping for full-body progress photos (one per cycle+session
  slot, replaceable, capped at 200 per account).
- **Explicit caching.** HTML and SPA routes always revalidate (reloading
  brings the new version); hashed assets are immutable for a year.
- **Every change creates its tests.** A project rule, applied in the same
  commit, with coverage thresholds that fail the suite.

## API

| Method | Route | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/health` | — | Service status |
| GET | `/api/docs` | Cookie in production | Swagger UI (open in Preview/local) |
| GET | `/api/openapi.json` | Cookie in production | OpenAPI specification (open in Preview/local) |
| GET | `/api/auth/config` | — | Google Client ID (web and iOS) |
| POST | `/api/auth/google` | — | Sign in with Google (`{ credential }`) |
| POST | `/api/auth/logout` | — | Log out |
| GET | `/api/auth/me` | Cookie | Session user |
| GET | `/api/state` | Cookie | The account's quest state |
| PUT | `/api/state` | Cookie | Save state (validated DTO) |
| DELETE | `/api/state` | Cookie | Hard reset: deletes state and progress photos |
| POST | `/api/avatar` | Cookie | Upload the hero photo (multipart, `avatar` field) |
| GET | `/api/avatar` | Cookie | Hero photo (owner only, no public URL) |
| DELETE | `/api/avatar` | Cookie | Remove your own photo |
| GET | `/api/progress-photos` | Cookie | The account's progress photos, in chronological order |
| POST | `/api/progress-photos` | Cookie | Upload a session's photo (multipart `photo` + `cycle`/`block`/`session`; replaces the slot) |
| GET | `/api/progress-photos/:id` | Cookie | Progress photo (owner only, no public URL) |
| DELETE | `/api/progress-photos/:id` | Cookie | Delete a progress photo |

Errors always in the same format with the correct HTTP code:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "profile.decond: Too big: expected number to be <=14" } }
```

The client shows errors and successes as floating notifications (Radix
toasts). Full interactive documentation at
https://hstquest.com/api/docs

## Authentication and hero photo

Real Google sign-in is active in production. The flow: Google Identity
Services delivers an ID token, the backend verifies it against Google's
public keys (signature, issuer, audience and expiry) and issues the
session. Google is the only sign-in: the pre-Google demo mode was
removed as dead code; an inherited demo session can still log out from
Settings and come back with Google.

**Hero photo precedence:** your own uploaded photo > Google profile photo
(by default when connecting the account, from the ID token's `picture`
claim) > initials placeholder. Removing your own photo restores Google's.
On mobile, the picker offers Files, photo library or camera
(`accept="image/*"` without `capture`, so the native iOS/Android sheet
gives all three options). The full secured upload flow is described in
[Technical decisions](#technical-decisions); the photo is seen in Hero, in
the Map header and in the Settings account row.

To activate sign-in on your own deployment you need an OAuth Client ID
created by the project owner in
[Google Cloud Console](https://console.cloud.google.com/apis/credentials):
external consent screen ("HST Quest"), a **Web application** credential and
authorised JavaScript origins `https://hstquest.com` (production),
`https://hst-quest.vercel.app` (Vercel production alias),
`https://hst-quest-git-develop-stefano-dos-projects.vercel.app` (stable
alias of the `develop` branch Preview), `http://localhost:5173` and
`http://localhost:3001`. Every origin the login is opened from must be on
that list: if one is missing, Google blocks access with
`Error 400: origin_mismatch`. The unique URLs of each Preview deployment
change on every push and are not authorised; to test sign-in in Preview,
use the branch alias. The Client ID is set as `GOOGLE_CLIENT_ID` in the
server environment, never in code.

The button runs in **popup mode on every browser, iOS included**
(Safari and Chrome on iOS too), as in v1.8.2 with COOP
`same-origin-allow-popups`. A redirect mode for iOS was tried on
`develop` and reverted in full: no browser detection, no `login_uri`,
no `/api/auth/google/redirect` endpoint and no authorised redirect
URIs needed in Google Cloud (any registered for that experiment are
simply unused). The CSP keeps `form-action 'self'`; the only header
kept from that experiment is the `Permissions-Policy` delegation of
`identity-credentials-get` to `accounts.google.com`, because Google's
iframe needs it for the FedCM account picker of the popup button in
Chrome. On iOS the popup remains as intermittent as it was before the
experiment — that is the accepted behaviour. A regression test
requires a serverless entry in `api/` for every route in
`server/app.ts`.

## Local development

Requirements: Node ≥ 20.

```bash
npm install
npm run dev:api   # backend at http://localhost:3001 (tsx, hot reload)
npm run dev       # Vite frontend with /api proxy -> :3001
```

With no environment variables it runs with in-memory persistence;
sign-in needs `GOOGLE_CLIENT_ID` (see `.env.example`).

With Docker, the same backend and the compiled frontend in a single image,
with persistence in a volume:

```bash
docker compose up --build
# http://localhost:3001  ·  Swagger at http://localhost:3001/api/docs
```

## Environment variables

Names only; values live in Vercel (encrypted) or the local environment,
never in the repository. Template in `.env.example`.

| Variable | What for | Required |
| --- | --- | --- |
| `GOOGLE_CLIENT_ID` | Google web OAuth Client ID; activates real sign-in | In production |
| `GOOGLE_IOS_CLIENT_ID` | iOS OAuth Client ID (bundle ID `com.stefanodo.hstquest`); served by `/api/auth/config` to the SwiftUI app | Optional: the app already carries it in `Info.plist` |
| `AUTH_SECRET` | Signs JWT sessions; without it they are ephemeral | In production |
| `BLOB_READ_WRITE_TOKEN` | Persistence in Vercel Blob; injected by Vercel when connecting the store | On Vercel |
| `DATA_FILE` | Path of the JSON file in Docker (`/data/hst-quest.json`) | In Docker |
| `VITE_GOOGLE_CLIENT_ID` | Local build only; on Vercel the app asks `/api/auth/config` for the Client ID | No |

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite frontend in development (`/api` proxy → `:3001`) |
| `npm run dev:api` | Express backend with hot reload |
| `npm run build` | Frontend typecheck + production build to `dist/` |
| `npm run build:server` | Compiles the backend to `dist-server/` |
| `npm start` | Serves backend + compiled frontend (Docker/local) |
| `npm run preview` | Previews the frontend build |
| `npm test` | Full Vitest suite (457 tests) |
| `npm run coverage` | Suite with v8 coverage and thresholds ≥ 80 % |
| `npm run generate:api` | Regenerates `openapi.json` and frontend types from the DTOs |
| `npm run ios:assets` | Regenerates the iOS icon SVG layers (light and dark) from `resources/icon.svg` |
| `npm run ios:open` | Opens the SwiftUI iOS project in Xcode (Mac only) |

## Tests and coverage

```bash
npm test           # 457 tests
npm run coverage   # measured coverage with thresholds that fail the suite
```

**Project rule: every change creates its tests in the same commit** —
logic, endpoint, DTO, persistence adapter, component, store, hook, route or
configuration — keeping coverage ≥ 80 % of lines and functions. No tests,
no push. GitHub Actions CI (`.github/workflows/ci.yml`, check
**Tests and builds**) runs the full suite plus the web and server builds on
every pull request to `main` and `develop` and on every push to `develop`.

Coverage measured with Vitest (v8) over logic, stores, hooks and backend:
**92.71 % of lines and 94.21 % of functions** across the measured set
(measured on v1.8.2); the pure method logic (`src/lib/hst.ts`) and the
progress-photo logic (`src/lib/progress-photos.ts`) are at **100 % of
lines and functions**, the MobX stores at 99.31 % / 97.14 % and the
hooks at 100 % / 100 %.
`vitest.config.ts` sets 80 % thresholds on lines and functions.

The suite covers, by area: HST method logic (ladder, blocks, cycles,
regeneration), API/DTO/auth/Swagger with uniform errors, Blob repository,
MobX stores (initial state, actions, `computed`, reactions), hooks with
`renderHook`, protected routes and lazy loading, menu by route, session
sheet, hero photo and progress photos on client (crop, carousel, viewer,
reset without ghosts) and server (magic bytes, sharp, limits, cycle+session
slot, replacement and deletion), Google sign-in (button rendering, FedCM,
error notice), `.gitignore`, release version and documented branch flow.
Real bugs found in production — Google button not painting, popup blocked
on desktop, sparse arrays turned into `null`, session sheet jump — have
their regression tests.

## Security

- **Secrets only in Vercel**, encrypted and delivered to the server at
  runtime. Audit of the repository, its history and the served bundle: no
  secret or variable value; the code only references names. `.gitignore`
  ignores every `.env` variant (`.env*` with a `!.env.example` exception),
  verified by test.
- **Dependencies audited** (421 lockfile packages against the OSV
  database): no known vulnerabilities. The migration to Zod 4.6.7 closed
  the high vulnerability GHSA-mrhx-c7xc-m3w5, unpatched in the 3.x branch;
  DTOs bound arrays and the JSON body is limited to 1 MB.
- **Secured routes**: without a session, `401` in the API and only login in
  the app. HS256 JWT session in an `httpOnly` cookie.
- **Security headers and rate limiting**: API responses carry
  `nosniff`, frame denial, a trimmed referrer, closed browser
  permissions and a closed CSP (Swagger gets its own for its CDN);
  the static site carries its own in `vercel.json`, opening Google
  only for sign-in. Its COOP is `same-origin-allow-popups`: plain
  `same-origin` severs the Google sign-in popup on browsers without
  FedCM (Safari on iPhone) and the credential never returns. Per-IP in-memory limits: 300 requests/minute on
  the API, 20/minute on sign-in, `429` with `Retry-After` beyond.
- **Daily automatic backup**: a Vercel cron (03:00 UTC) calls
  `/api/cron/backup`, guarded by the `CRON_SECRET` bearer; it copies
  the whole private Blob prefix to `hst-quest-backups/<date>/` and
  prunes copies older than 14 days.
- **Hardened photo upload**: mandatory session, multipart limit, magic
  bytes, megapixel cap, re-encoding without EXIF/GPS and private per-account
  storage with no public URL. Applies equally to the hero photo and to
  full-body progress photos (the latter capped at 200 per account with
  individual deletion; soft reset and hard reset delete them all).
- **Per-account data**: state and photos live in a private Blob store, one
  JSON per user; nobody accesses another account's data.

## Deployment

The code lives in the `stefanodo/hstquest` repository, connected to the
`hst-quest` Vercel project: **continuous deployment**. The production branch
is `main`: every push to `main` that passes the suite and the build deploys
automatically to https://hstquest.com (with
https://hst-quest.vercel.app as the Vercel production alias; configuration in
`vercel.json`). Any other branch (`develop`, `feature/*`, `release/*`,
`hotfix/*`) generates a **Preview** deployment with its own URL on every
push, to test the change in a real environment before merging it; production
never deploys from a branch other than `main`. In production, data lives in
**Vercel Blob** (private store `hst-quest-data`, region `fra1`): progress
survives cold starts and redeploys.

## Versioning and releases

[Semantic Versioning](https://semver.org/): `MAJOR.MINOR.PATCH`. The version
lives in `package.json` as the single source of truth; the build injects it
into the frontend (Vite `define`) and the Settings page shows it
(`HST Quest v1.11.11`). The OpenAPI version matches the release, and a test
watches that `package.json`, Settings, OpenAPI, README and CHANGELOG do not
drift apart.

The first formal release was **v1.0.0** (27 December 2026): complete
product in production, public API defined in OpenAPI and protected by
tests. **v1.1.0** (27 December 2026) adds full-body progress photos as
compatible new functionality, with no breaking API changes, and therefore
bumps the minor version. A breaking API or data-format change will bump the
major; fixes, the patch. **v1.2.0** (28 December 2026) is the native SwiftUI
iOS app release with Liquid Glass — Google sign-in, Apple Health, rotatable
3D medals with engraved backs, soft/hard reset and real-time Activity rings
on iOS and web — compatible new functionality with no breaking API changes,
and therefore bumps the minor version. **v1.3.0** (28 December 2026) is
the public landing release: "HST without the notebook" as the first view
before the app, with the exact entry flow — landing first, login only
after "Entrar a entrenar", session stays in the app and signing out
returns to the landing — plus GitHub Actions CI with the mandatory
**Tests and builds** check and the bilingual README. Compatible new
functionality with no breaking API changes, and therefore bumps the
minor version. **v1.4.0** (28 December 2026) is the own-domain
release: hstquest.com as the canonical home, SEO (robots, sitemap
and the static HST method page) and a large Open Graph social card
so sharing the link shows "HST without the notebook" with no trace
of the Vercel alias. Compatible new functionality with no breaking
API changes, and therefore bumps the minor version. **v1.4.1** (28 December 2026) fixes the social-card text
in production (vector paths, no server fonts). **v1.5.0** (28 December
2026) adds Spanish and English across landing, web app and iOS, with
auto-detection and a manual selector, and locks web/iOS versions in sync.
**v1.6.0** (28 December 2026) adds the English landing at `/en` with its
own social card, canonical and `hreflang`. **v1.6.1** (28 December 2026)
fixes an iOS compile error and Settings spacing. **v1.7.0** (28 December
2026) adds the bilingual 404, security headers and rate limiting,
production-protected API docs, the daily automatic backup and account
deletion from Settings on web and iOS (type **BORRAR CUENTA** /
**DELETE ACCOUNT**). **v1.8.0** (28 December 2026) adds the official
support email support@hstquest.com and the deletion-receipt email with
its participation medal, sent for real through Resend. **v1.8.1**
(28 December 2026) keeps the iOS delete-account entry only in the reset
section, never in the account card. **v1.8.2** (28 December 2026) fixes Google sign-in on mobile: the static
site's COOP is `same-origin-allow-popups` so the Google popup can return
the credential on browsers without FedCM. **v1.8.3** (29 December 2026)
removes the dead code left behind by the old demo sign-in and other
orphans, and adds the root `LICENSE` showcase notice; Google is the only
sign-in. **v1.8.4** (29 December 2026) makes
Google show the real logo and the «HST Quest» site name in results:
raster favicon PNGs instead of the embedded SVG and `WebSite` structured
data on the home page. **v1.8.5** (29 December 2026) briefly added
Vercel Web Analytics, never enabled in the Vercel panel, and
**v1.8.6** (29 December 2026) removes it
entirely: no analytics package, events or tracking. **v1.9.0**
(30 December 2026) adds drag-and-drop exercise reordering from the right-hand three-line handle inside
the session — jump a busy machine without losing marked sets; the
only the three lines themselves grab when the user decides to reorder, so normal scrolling over the rest of the right-hand section never starts it; the order you leave persists as the new base order and can be changed
again mid-workout or the next day (stable exercise id plus a
reindexed integer `order` field in the same per-account state
document) — and user-to-user routine sharing: a revocable
`/rutina/<code>` link carrying exercises, groups, order and sets
without weights, so the other account loads the structure and
enters its own kilos. It also adds the adjustable 3-minute rest
timer between sets, shown animated just above the active
exercise: while it counts (paused included) the remaining Done
buttons of that exercise stay locked, and finishing or
cancelling it enables only the next set, sequentially. Each
exercise can also be reset to zero — all its Done sets cleared,
timer gone, sequential flow back to Set 1 — without touching
other exercises, kilos or order. Boost Performance is now the
default method (only the habitual 15RM is entered; 10RM and 5RM are
inferred), the former method is Pro for experts with all fields
customisable, routine sharing gains a QR beside the link, Done sets
undo in reverse order (3→2→1), and the Map shows the real
Monday/Wednesday/Friday calendar with rest days, weekends, sessions
locked until their planned day and recalculation after a late
completion. **v1.9.1** (30 December 2026) darkens the accent text tone in light mode only (eyebrows and labels reach AA contrast); dark mode unchanged. **v1.9.2** (30 December 2026) is the one-off hard reset with a verified prior backup, so everyone chooses Boost +10 %, Boost +20 % or Pro from a clean setup. **v1.9.3** (30 December 2026) announces Boost and Pro on the ES/EN landing — just add the weight you currently lift for that boost you are looking for, with a realistic progression and without forcing it, while Pro stays for experienced users who customise their weights — and fixes Mission drag and drop as insertion between cards, with the highlighted gap also at the start and end of the list. **v1.10.0** (1 January 2027) brings the new vector logo — a cream H with two flat amber chevrons ending at the midpoint of the uprights on night blue, as an adventure arrow — as a single SVG source for favicon, headers, manifest, OG card, email and the iOS icon in light, dark and tinted variants, with the four brand variants versioned in `brand/`; plus the widened SEO layer: prerendered ES/EN landing with no visible flash, a single real 404 (English under `/en/*`, Spanish elsewhere), method pages with Boost vs Pro and FAQs, and a separate classic-bodybuilding editorial page (ES/EN) linked from the method and the sitemap, with links styled without underlines. Full
history in
[CHANGELOG.md](CHANGELOG.md), in
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) format.

## Branch flow and contributing

GitFlow-style flow adapted to continuous deployment; full detail in
[CONTRIBUTING.md](CONTRIBUTING.md):

- **`main`**: only published, tagged code (`vX.Y.Z`). It is Vercel's
  production branch; no direct work happens on it.
- **`develop`**: day-to-day integration. **`feature/<name>`** branches are
  born from `develop` and return to `develop` when done.
- **`release/x.y.z`**: created from `develop` only when it is time to
  prepare the next version (no empty release branch is kept). Only fixes,
  the version bump and the CHANGELOG closing go in there. On closing, it is
  merged into `main`, tagged `vX.Y.Z`, the GitHub release is created and
  `main` is merged back into `develop`.
- **`hotfix/x.y.z`**: urgent fix from `main`, merged into `main` with its
  tag and back into `develop`.
- Every push outside `main` generates a **Preview** deployment on Vercel;
  production only deploys from `main`. Every change creates its tests in the
  same commit and goes into the CHANGELOG's `[Unreleased]`.

## Project structure

```
src/                  React + TypeScript frontend
  stores/             MobX: RootStore + AuthStore, QuestStore, ProgressPhotosStore, UiStore, ToastStore
  hooks/              useMediaQuery, useOnlineStatus
  components/         ActivityWidget, DraftForm, ExerciseEditor, HeroAvatar, NavigationMenu,
                      NegativesSwitch, ProgressPhotos, RegenCard, Toasts, Icons
  pages/              Landing, Login, SetupPage, MapaPage, MisionPage, HeroePage, AjustesPage,
                      NotFound (bilingual 404); lazy per route
  i18n/               i18next config + typed ES/EN resources (common, landing, app)
  routes/             routes.tsx (route map) + QuestLayout (secured layout, RequireAuth, dialogs)
  services/           api.ts (typed client) + api-types.ts (GENERATED from OpenAPI)
  lib/hst.ts          Pure HST method logic (shared and 100 % tested)
  lib/avatar-crop.ts  Square photo crop maths (pure and tested)
  lib/progress-photos.ts  Progress photo ordering and labels (pure)
  lib/version.ts      Release version injected from package.json
server/               Express + TypeScript backend
  dtos.ts             Zod DTOs: API source of truth
  openapi.ts          OpenAPI specification generated from the DTOs + Swagger UI
  auth.ts             JWT session, Google verification, secured-route middleware
  avatar.ts           Hero photo: magic bytes, limits and sharp re-encoding without EXIF
  progress-photo.ts   Progress photo: same pattern, WebP fitted into 1080×1440 without cropping
  repository.ts       Swappable repository (Vercel Blob / file / memory; Postgres without touching endpoints)
  email.ts            Deletion-receipt email via Resend (embedded medal/logo, named sender, reply-to)
  backup.ts           Daily Blob backup copy + 14-day pruning (cron, CRON_SECRET-guarded)
  security.ts         API security headers, CSP and per-IP rate limiting
  medal-card.ts       Participation-medal PNG generated server-side (sharp)
  og-card.ts          Social card PNG (ES/EN) generated server-side
  errors.ts           Uniform errors { error: { code, message } }
  app.ts              Endpoints (same app on Vercel and Docker)
  index.ts            Docker/local entry (API + compiled frontend)
api/*.ts              Vercel serverless entries (one per route, same Express): auth, state,
                      account, avatar, progress-photos, og, medal, docs, health, cron/backup
public/               Static per-language landing/method pages, robots.txt, sitemap.xml
tests/                457 tests: logic, API, repository, stores, hooks, routes, components,
                      hero photo, progress photos, Google sign-in, .gitignore and version
scripts/              write-openapi.ts (codegen) + generate-ios-assets.mjs (iOS icon) + generate-favicon.mjs (favicon PNG)
ios/                  Native SwiftUI iOS app (Xcode); outside the web deployment (.vercelignore)
resources/            iOS icon in SVG (the PNG is generated)
brand/                Logo masters in SVG (dark, white, mono) + brand README; not served
openapi.json          Generated specification (versioned)
README.md             Main README in English (this version)
README.es.md          README in Spanish
CHANGELOG.md          Version history (Keep a Changelog + SemVer)
CONTRIBUTING.md       Branch flow (develop / feature / release / hotfix), SemVer and test rule
Dockerfile            Single frontend + backend image
```

## Native SwiftUI iOS app

The iOS version is **native SwiftUI** (`ios/HSTQuest.xcodeproj`), with the
iOS 26 **system Liquid Glass** — `.glassEffect`, `GlassEffectContainer`,
`.glass` and `.glassProminent` buttons, system TabView and toolbar — and
Apple's capabilities, instead of a wrapped web view. Parity with the web:
login; Map with profile photo, streak, Activity widget (cycle/week/level
rings in real time per ticked set and Week · Cycle · Weight chart) and
session trail with RM bosses; Mission with exact kilos, compact Activity
rings that move with every "Hecha" (done), tickable sets and completion only
with all sets done; Hero with large photo, level and XP, statistics,
medals, photographic archive with the first photo fixed and body weight with
curve, logging and history; Settings with account, cycle and exercises with
their 15RM/10RM/5RM maximums and soft reset to block 1 / hard reset to day 0
with the same confirmations as the web. The profile photo follows the web
precedence: your own uploaded photo (`/api/avatar`, with the session),
Google photo and initials, and uploading it opens the same **"Encuadra tu
foto"** (frame your photo) dialog as the web: square crop with drag to move,
pinch and 1–3 zoom slider, rendered to compressed 512×512 before uploading
(the original never leaves the iPhone). Every sheet that closes by dragging
carries the **system drag indicator**
(`presentationDragIndicator(.visible)`), the little bar at the top that
signals it can be dragged down to close: session detail in Map (medium and
large detents, opens large, with generous air after the bar and wide side
margins), session-completion celebration with its progress photo (medium
and large) and "Encuadra tu foto" (large).

It consumes the **same Vercel API** as the web
(`https://hst-quest.vercel.app`) with Swift models mirroring the backend
DTOs; the httpOnly session persists in URLSession's cookie store. The method
logic lives in Swift (`ios/HSTQuest/Models/HSTLogic.swift`, mirror of
`src/lib/hst.ts`) with its tests in `ios/HSTQuestTests`.

No conflict with Vercel, verified by test: `.vercelignore` excludes `ios/`
and `resources/` from the deployment, the web build is still
`npm run build` with `dist/` output, production only deploys from `main`,
and Docker does not include `ios/` either (`.dockerignore`).

- **Provisional bundle ID, intended as final:** `com.stefanodo.hstquest`.
  After uploading the first build to App Store Connect it can no longer be
  changed; it must be confirmed before that moment. With a free account on
  your own iPhone it can still be adjusted.
- **Icon** Liquid Glass from Icon Composer (`ios/HSTQuest/AppIcon.icon`,
  `icon.json` + SVG layers of the logo: cream Greek columns with
  minimal fluting and two flat amber chevrons separated by a gap, thin and
  slightly above the middle — the "classic Athens gym" logo approved
  on 2 January 2027, first in develop for approval before
  production), versioned in the repo: cloning and running needs
  nothing generated. It follows the iPhone's system mode: the light
  variant is the default (white background and navy columns for
  contrast), the dark one keeps the cream columns on ink blue, and
  the tinted one is monochrome by luminance (white columns, darker
  grey chevrons). In `icon.json` they are `fill-specializations` and
  `image-name-specializations` with no flat key, because the flat key would
  shadow the specializations. `npm run ios:assets` only regenerates the
  layers if `resources/icon.svg` changes.
- Camera, photo library and Apple Health permissions declared in
  `Info.plist`.

### Trying it on an iPhone with a free account (without paying yet)

Requirements: a Mac with Xcode 26 or later (the app uses iOS 26 Liquid
Glass) and a free Apple account (Personal Team). The deployment target is
iOS 26.0, so it installs on iOS 26 and later (e.g. 27.4). If Xcode marks the
iPhone as incompatible, check the destination is not "My Mac" — the project
declares `SDKROOT = iphoneos` and ships a shared scheme — and that your
Xcode supports the device's iOS version: if the iPhone is ahead of Xcode,
update Xcode or download the iOS platform in Settings → Components.

```bash
git clone https://github.com/stefanodo/hstquest.git
cd hstquest && git checkout develop
open ios/HSTQuest.xcodeproj
```

In Xcode: **HSTQuest** target → **Signing & Capabilities** → tick
*Automatically manage signing* and choose your Personal Team (the one with
your name; if it does not appear, first sign in with your Apple account in
Xcode → Settings → Accounts). Until you choose it, Xcode warns "Signing for
"HSTQuest" requires a development team": that is normal, the team is not
versioned in the repo (`DEVELOPMENT_TEAM` is deliberately empty) and is
chosen once on each Mac; if after a `git pull` Xcode marks it team-less
again, choose your Personal Team again in Signing & Capabilities, it is the
same step. Connect the iPhone by cable or Wi-Fi, select it as destination
and press **Run**. The first time, the iPhone may ask you to trust the
developer in Settings → General → VPN & Device Management. Swift tests run
with **Product → Test**.

Free account limits: signing expires after **7 days** (run again from
Xcode), maximum 3 apps per device and only your devices. No TestFlight or
App Store until paying the Apple Developer Program membership.

If Xcode fails with "Command SwiftCompile failed with a nonzero exit code"
with no error line and "Could not read serialized diagnostics file … .dia"
warnings, the real error is masked: either corrupt cache or the compiler
frontend fell over type-checking (it happened with the large Mission and
photo-flow bodies, now decomposed into subviews). Procedure on the Mac, in
order: 1) Product → Clean Build Folder; 2) close Xcode and delete the
`HSTQuest-…` folder from `~/Library/Developer/Xcode/DerivedData` (the arrow
next to Derived Data in Xcode → Settings → Locations opens it);
3) File → Packages → Reset Package Caches; 4) reopen the project, choose
your Personal Team if it was deselected and Run. To see the concrete error
if it persists: Report Navigator (last icon in the sidebar) → latest Build
→ All Messages → expand the red "Compiling …" line; or build from Terminal
at the repo root with `xcodebuild -project ios/HSTQuest.xcodeproj -scheme
HSTQuest -destination 'generic/platform=iOS' build 2>&1 | grep -E
'error:|warning:'`, which prints the diagnostic without going through the
.dia files.

One concrete error to recognise: **"Type '()' cannot conform to 'View'"**
pointing at an assignment inside a `@ViewBuilder` (it happened in
`MapaView.chartView` configuring a `DateFormatter`). A loose assignment
in a view builder is read as a view of type `()`; configure formatters
and similar objects in a helper function outside the builder and call
it with a plain `let`. A regression test guards `chartView` against
loose assignments.

### Login: native Google now; Sign in with Apple with the paid account

**Native Google is integrated** with the official SDK (`GoogleSignIn-iOS`
via SPM, native system sheet, never a WebView). The app is configured with
the iOS-type OAuth client and `serverClientID` = web client, so the ID token
carries audience = web client and enters through the same
`/api/auth/google` endpoint as the web: same account, same persistent
httpOnly session in URLSession and sign-out that also signs out the SDK. The
backend also accepts the iOS client's audience (`GOOGLE_IOS_CLIENT_ID`).

The **iOS**-type OAuth client is already created in Google Cloud (name "HST
Quest iOS", bundle ID **`com.stefanodo.hstquest`**) and its Client ID — a
public identifier, not a secret — lives in `ios/HSTQuest/Info.plist`: in
`GIDClientID` and in its reversed form as the URL scheme, as the SDK
requires. With `git pull` on `develop` and **Run** in Xcode, "Continuar con
Google" (continue with Google) opens the native sheet and signs in with the
same account as the web.

Optional but recommended: create the `GOOGLE_IOS_CLIENT_ID` variable in
Vercel with that same Client ID, so `/api/auth/config` serves it to the app
and the backend also accepts its audience. It is not essential for signing
in: the iOS token carries audience = web client (`serverClientID`) and
production already verifies it.

**Sign in with Apple requires the paid account even to test it**: it is a
capability the free Personal Team cannot sign (Xcode rejects the build if
the entitlement is added), and it also requires enabling it on the developer
account's App ID. That is why the project does not include the entitlement
yet: adding it would break free signing, and the button says so without
promising access.

When the membership is paid, the exact step is:

1. In Xcode, HSTQuest target → Signing & Capabilities → **+ Capability** →
   **Sign in with Apple** (Xcode adds the entitlement and, with automatic
   signing, enables the capability on the App ID).
2. Send the identity token to the backend, which will verify it against
   Apple's public keys checking signature, issuer, audience (the bundle ID)
   and expiry, just as it verifies Google's today, and publish that backend
   in a release.

Coexistence in the same account: a single HST Quest account with linked
providers. Signing in with Apple, if the verified email matches an existing
Google account, links to it and keeps all progress; if the user hides their
email (Apple private relay), there will be no automatic match and they will
be offered linking by also signing in with Google. On the web, Google
sign-in remains; on iOS, Sign in with Apple alongside Google, as Apple
requires when there is third-party sign-in.

### Apple Health connected (HealthKit)

The connection with the Health app is integrated
(`ios/HSTQuest/Services/HealthKitManager.swift`): capability and entitlement
(`ios/HSTQuest/HSTQuest.entitlements`) in the project, which unlike Sign in
with Apple **do sign with the free Personal Team**, so it can be tested on
the iPhone without paying.

- Permission is requested **only on tapping "Conectar con Apple Health"
  (connect with Apple Health) in Settings**, never on opening the app. The
  system sheet asks to read body weight and save weight and workouts, with
  the purpose strings from `Info.plist` in Spanish. If denied, the app
  carries on the same with manual logging.
- **Weight**: the latest Health weight preloads the Hero field, and weight
  logged in the app is also saved to Health, without duplicating
  (deterministic sync identifier, and it is not rewritten if Health already
  has the same value within the last 12 h).
- **Workout**: completing a session saves it to Health as indoor traditional
  strength, with duration estimated from sets (4 min per set, between 30
  and 75 min; the app does not time it) and an identifier per cycle and
  session to avoid duplicating it.
- **Settings** shows the status and lets you connect and disconnect.
  Disconnecting stops use in the app; revoking the system permission is done
  in iOS Settings → Health → HST Quest (Apple does not allow doing it from
  the app).
- **Privacy**: health data is only read and written on the device, against
  the Health app. No health data leaves to the API or third parties, with no
  advertising or data mining.
- **Visible success**: connecting, saving weight and saving a workout are
  confirmed on screen (Settings, Hero and the Mission celebration); before
  writing, the sync identifier is checked so the sample does not already
  exist in Health, and partial permission is announced as such.

### iOS components and performance

The interface is native SwiftUI with system Liquid Glass: TabView,
NavigationStack, segmented Picker, Toggle, Slider, PhotosPicker,
SignInWithAppleButton, ProgressView, Swift Charts for Activity and the
weight curve, and `.glassEffect`/`.glass`/`.glassProminent` for the glass.
The Activity rings are a custom shape because Apple does not publish a
reusable rings component. No WebView.

Appearance: Auto follows the iPhone's light or dark mode and Light or Dark
force it, instantly from Settings, with a complete light Liquid Glass
palette (adaptive `hstPrimary` text, ambient background per scheme) and the
dark design intact.

Performance: remote images with in-memory cache and ImageIO downsampling to
the painted size, uploads reduced before sending, lazy lists, parallel
startup and coalesced saving when ticking sets.

Reliable ticking: tapping "Hecha" ticks the set instantly and it does not
untick itself. Every local change raises a revision, a single PUT travels in
flight (other saves queue, never reaching the server out of order) and the
server confirmation is only applied if nobody touched anything since the
request left; with newer changes the old response is discarded and local
state wins. The wait is visible in the set's own button — system
ProgressView and "Guardando…" (saving) over Liquid Glass — until it stays
"Hecha", and a discreet "Guardando…" indicator covers the rest of the saves
without blocking touches.

## Roadmap

HST Quest exists in three versions:

- **Muse**: a space inside Muse, with per-person data and each user's Muse
  as the warrior hero.
- **Web (this repository)**: https://hstquest.com
- **App Store (in preparation)**: native SwiftUI iOS app with system Liquid
  Glass (see "Native SwiftUI iOS app"), first on the iPhone with a free
  account — with Apple Health already connected — then TestFlight and the
  store with Sign in with Apple. The web cannot read Health; the app can.

On the web, the natural next steps are migrating persistence to Postgres
when volume demands it (the `Repository` interface already allows it without
touching endpoints) and continuing to iterate the Liquid Glass design.

## Support

Questions or problems: [support@hstquest.com](mailto:support@hstquest.com).
The same address is linked from the landing footer, the HST method pages,
the 404 page and Settings on web and iOS, in a link colour that adapts to
light and dark mode instead of the browser default. The header's HST
method link uses the same pill without the dot the other links carry:
the dot is only generated on links without the `no-dot` class, so it
cannot reappear through specificity or rule order.
Deleting an account emails a proof of closure stating that, at the
user's request, their data is no longer in the database, with a warm
invitation to return whenever they wish, with a participation medal
embedded in the email itself (inline CID attachment, no external
image URL to break) as a keepsake, under the app logo and sent as
**HST Quest Support** <support@hstquest.com>, to the user alone
(no cc or bcc) with replies going to support@hstquest.com.

## Licence

Public professional-showcase repository: the code is shown for portfolio
purposes. All rights reserved; no licence for use, copying or distribution
without the author's express authorisation. See [LICENSE](LICENSE).
