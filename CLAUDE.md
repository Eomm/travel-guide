# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

A personal travel guide: a static React 19 + Vite SPA (react-router, deployed to GitHub Pages under `/travel-guide/`)
whose content is one JSON5 file per trip. `README.md` and `schema/README.md` are detailed and authoritative; read
them before changing trip data, the schema, the Planner, audio or maps.

## Commands

Node >= 22.18 (`.nvmrc`). Scripts in `scripts/` are `.ts` run directly by Node's built-in type stripping (no tsx/ts-node),
so they can only use erasable TypeScript syntax and must import with explicit `.ts` extensions.

```sh
npm run dev          # dev server (trips served from memory, reloads on trips/ changes)
npm run build        # tsc -b + vite build; fails if any trip has errors
npm run lint         # eslint
npm run typecheck    # tsc -b (app + scripts)
npm run check:trips  # schema + semantic checks on every trips/*/trip.json5; exit 1 on errors
npm run gen          # regenerate src/model/trip.gen.ts and validate-trip.gen.js from the schema
npm run audio -- --dry-run [--trip <slug>] [--limit N]   # TTS audio guides via local Ollama
npm run android:apk  # local build with base / → Capacitor android/ → debug APK (needs Android SDK + JDK 21)
```

`trips/private-*/` is git-ignored: private trips exist only locally and reach the phone through the Android
app (Capacitor, `capacitor.config.json`, `android/`), never GitHub Pages. See README "Private trips and the
Android app".

There is no test suite: verification is `lint`, `typecheck`, `check:trips` and `build` (CI runs lint, a
generated-files-up-to-date check, and build). Google Maps needs `VITE_GMAPS_KEY` / `VITE_GMAPS_MAP_ID` in
`.env.local`; without them the app works but has no maps.

## Architecture

**Data pipeline (build time, not bundled).** `trips/<slug>/trip.json5` (folder name = URL slug, referenced files
live next to it) → `scripts/load-trips.ts` (parse JSON5, Ajv schema validation, semantic checks, referenced-file
existence, TTS audio check) → `scripts/vite-plugin-trips.ts` publishes `data/index.json`, `data/<slug>/trip.json`
and every referenced file under the base path. The app fetches these at runtime via `src/data/trips.ts`
(`loadTripIndex`, `loadTrip`); trip data is never imported into the JS bundle. `check:trips` uses the same loader.

**Schema is the source of truth.** `schema/trip.schema.json` → `npm run gen` → `src/model/trip.gen.ts` (types) and
`src/model/validate-trip.gen.js` (precompiled Ajv validator so the browser doesn't compile the schema). Never edit
`*.gen.*`; after any schema change run `npm run gen` and commit the output (CI fails otherwise). Unknown keys are
rejected; custom data uses `x-` keys. Rules JSON Schema can't express live in `src/model/checks.ts`, which is shared
by the build, `check:trips`, and the in-browser Planner, so they must stay isomorphic (no Node APIs in `src/model/`).

**`src/model/`** holds pure, UI-free domain logic used by both the app and the scripts: validation/issues, checks,
opening hours, budget rules, geo/route helpers, formatting, and `edit.ts` (pure trip mutations used by the Planner).

**App.** `/` lists trips; `/:slug` is `src/pages/TripLayout.tsx`, which loads the trip once and provides it via
`useTrip()` (`src/data/trip-context.ts`) to the tab pages in `src/pages/trip/` (itinerary, places, logistics,
budget, resources). `/plan/...` is the Planner: `src/pages/planner/` (UI) + `src/planner/` (state via `usePlanner()`, drafts in
`localStorage` keyed `travel-guide.planner.<slug>`, import/export). It edits a trip in the browser, re-runs the
same validation after each change, and exports a `trip.json` the user commits by hand. An app-wide audio player
(`src/audio/`) keeps playing across pages.

**Audio guides.** A track has `src` (a file) or `script` (text). `npm run audio` (`scripts/generate-audio.ts`,
`scripts/tts.ts`) renders scripts with Ollama into `trips/<slug>/audio/tts/<sha256>.mp3` (hash of model, voice,
text) and deletes unused ones; trip files are never rewritten — the build injects the generated file as `src` at
publish time. The deploy workflow's `audio` job does this on push to `main` and commits the result.

## Conventions

- **i18n**: every UI string goes through `t` from `useI18n()`. Add keys to `src/i18n/it.ts` (the reference
  language; key form `<area>.<name>`) and the same key to `en.ts` and `ja.ts` (a missing key is a type error).
- **Styles**: design tokens are CSS custom properties in `src/styles.css` (with a dark-theme block); everything
  else is a CSS module beside its component (`Foo.tsx` + `Foo.module.css`) using those tokens. Mobile-first, tap
  targets ≥ `var(--tap-size)`.
- **Dates/prices**: use `src/model/format.ts` (dates are plain `YYYY-MM-DD`, no timezone shifts; prices in the trip
  currency with the optional rough conversion, or `<Price amount />`).
- **Docs**: user-facing behavior is documented in `README.md` / `schema/README.md`; update them with the change.
- **Commits**: Conventional Commits with a lowercase, plain-English subject (`feat: show …`, `fix: keep …`).
