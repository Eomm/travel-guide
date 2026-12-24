# travel-guide
A personal travel guide as a static website

## Development

Requirements: Node.js >= 24 (see `.nvmrc`); scripts in `scripts/` run with Node's built-in TypeScript support.

```sh
npm install
npm run dev        # start the dev server
npm run build      # type-check and build to dist/
npm run preview    # serve the production build
npm run lint       # lint the sources
npm run typecheck  # type-check only (app and scripts)
npm run check:trips  # validate trips/*/trip.json5 (schema + checks, see schema/README.md)
npm run gen        # regenerate the trip types and validator after a schema change
npm run audio      # generate the text-to-speech audio guides (see Audio guides)
npm run android:apk:docker  # build the Android app with every local trip (see Private trips and the Android app)
```

The app is served under `/travel-guide/` by default; set `BASE_PATH` to build for a different base path.

## Trips

Each trip lives in its own folder, `trips/<slug>/trip.json5` (or `trip.json`), next to the files it references
(audio, images); the folder name is the URL slug. See `schema/README.md` for the format.

The Vite plugin `scripts/vite-plugin-trips.ts` publishes the trips as static data under `<base>data/`:

- `data/index.json`: the list of trips (slug, title, subtitle, dates, cover), sorted by start date;
- `data/<slug>/trip.json`: the validated trip as plain JSON;
- `data/<slug>/<path>`: every relative file the trip references, at the same relative path (generated audio
  included, see Audio guides).

`npm run build` fails when any trip has errors (same report as `npm run check:trips`); warnings are printed only.
`npm run dev` serves the same URLs from memory and reloads on changes in `trips/`: an invalid trip is left out
and its errors are shown in the terminal and in the browser overlay. The app reads the data at runtime through
`src/data/trips.ts` (`loadTripIndex`, `loadTrip`), never from the JS bundle.

## Audio guides

An audio track has either a file (`src`) or a text to read (`script`):
`npm run audio` reads every `script` without `src` with text-to-speech, with the local [Ollama](https://ollama.com)
model `lfm3-audio`, into `trips/<slug>/audio/tts/<hash>.mp3`; commit these files. The trip files are not rewritten:
the build publishes the generated file as the track's `src`, and the script as its transcript when it has none. A
track whose file is missing shows "Audio not available yet", and `check:trips` prints a warning.

```sh
ollama pull lfm3-audio                 # once: 2.1 GB, needs Ollama >= 0.40.12
npm run audio                          # generate what is missing, delete the files no track uses
npm run audio -- --dry-run             # only list what would be generated or deleted
npm run audio -- --trip hiroshima-sample --limit 3
```

- The file name is the sha256 of model, voice and text: an unchanged track is skipped, a changed text (or voice, or
  language) is generated again and the old file deleted. The tracks are read following the itinerary (day by day,
  each stop and then its place, then the places in no day), so an interrupted run leaves the first days ready.
- The voice speaks the track's `language`, else the trip's, and is female unless the track says `voice: 'male'`
  (`scripts/tts.ts` maps the language tags to the model's voices). `OLLAMA_URL` points to another Ollama server
  (default `http://localhost:11434`).
- A script longer than 4096 characters (the most one request takes, about 4 minutes of audio) is read in parts,
  split at paragraphs, then sentences.
- **Cost**: roughly a second of generation per second of audio on an Apple Silicon Mac (it varies with the load),
  about 1.8 s on a GitHub runner (CPU only); ~16 characters per second of audio. The MP3 is mono, 64 kbps: ~480 KB per minute, and
  every version stays in the git history, so generate a long text once it is final.

On every push to `main` the `audio` job of the deploy workflow does the same: when something is missing it starts
Ollama on the runner (the model is cached), generates it, commits it as `chore: generate the audio guides` and
deploys that commit. Runs that have nothing to generate skip Ollama. Generating locally first saves the CI time;
the result is the same file.

## UI conventions

- **Routes**: `/` lists the trips; `/:slug` is `src/pages/TripLayout.tsx`, which loads the trip once (header,
  bottom tab bar, loading/error states) and renders the pages in `src/pages/trip/` (itinerary, places, logistics,
  budget, resources). Inside them, `useTrip()` (`src/data/trip-context.ts`) returns `{ slug, trip }`.
  `/:slug` opens the itinerary on today (when the trip includes it) or on the first day, `/:slug/day/:date` on one
  day. The itinerary tab returns to the day last shown in the browser tab (`src/data/last-day.ts`, sessionStorage),
  so a visit to the budget or the resources does not lose it; opening the trip from the list starts again from today.
- **Device state**: what the site remembers lives in `localStorage`, per device and never in the trip file: the
  theme, the hidden maps, the budget records left out of the totals, and the things to do before the trip ticked
  in the Logistics tab (`src/data/todos.ts`, see `schema/README.md`).
- **Styles**: design tokens (colors, spacing, radius, fonts and font sizes, shadow, easing, layout sizes) are CSS
  custom properties in `src/styles.css`, together with the reset and base element styles. Everything else goes in
  a CSS module next to its component (`Foo.tsx` + `Foo.module.css`) and uses the tokens. Mobile-first; tap
  targets at least `var(--tap-size)` (44px).
- **Look**: wayfinding signage. Colors are OKLCH, neutrals tinted toward the ink-blue accent; the marigold
  `--color-signal` marks only what is happening now (today). Elevation is declared once: surfaces have a
  border, only floating elements (bars, player, map markers) a shadow (`--shadow-float`); bigger containers get
  bigger corners, small controls are pills. Fonts are self-hosted (`@fontsource-variable`, so the Android app
  works offline): Bricolage Grotesque for headings, names and clock times, Public Sans for text, both with
  tabular figures. The itinerary of a day is drawn as a rail line: moves are solid (vehicles) or dotted (walk,
  bike) segments, stops hang from it with their number on the line and show time and name on one line, like a
  departure board. A move shows the line (or the mode), then `from → to`, distance, price and the directions
  icon. The right side is one column down the day: every duration (the stay at a stop, a move), and under it
  the Google Maps icon (directions for a move, the pin for a stop, the start and the end). A placeholder (a hole
  of the plan still to fill) is a dashed card in the warning color with a "+" on the line instead of a number;
  the day tabs mark the days that have one with a dashed dot, and the day recap counts them. On the current day a "Now" marker sits on the line before the
  first stop still to come (the only animation, off with reduced motion). The day tabs scroll with the mouse
  wheel too. Prices in the trip currency are marked with a yellow highlighter (`--color-money`). Each place
  category has its own hue (`categoryHue` in `src/model/places.ts`: fixed for the known ones, derived from the
  name for the others) on its badges and its filter chip. No all-caps labels, no glyphs as icons.
- **Theme**: the app follows the OS theme (light/dark) until the user picks one with the button in the header;
  the choice is saved in `localStorage` (`travel-guide.theme`) and applied before the first paint (`index.html`).
  The state lives in `src/theme/` (`useTheme()`); `:root[data-theme='dark']` in `src/styles.css` switches
  `color-scheme`, and every color token is a `light-dark()` pair.
- **i18n**: every UI string goes through `t` from `useI18n()` (`src/i18n/i18n.ts`). To add a string, add the key
  to `src/i18n/it.ts` in its area (`<area>.<name>`) and the same key to `src/i18n/en.ts` (a missing key is a type
  error); `{name}` placeholders are filled by `t('key', { name })`. The language is the saved choice, else the
  browser language (it/en), else Italian.
- **Formatting**: `src/model/format.ts` formats dates (`YYYY-MM-DD`, no timezone shifts), prices in the trip
  currency with the rough conversion (or `<Price amount />` in `src/components/`) and durations.

## Google Maps

Each itinerary day shows an embedded Google map (`src/pages/trip/itinerary/DayMap.tsx`): numbered markers for the
start and the stops, real routes for walk / drive / bike legs (Maps JavaScript API, Routes library) and dashed
straight lines for the others (Google has no transit data in Japan); its header has the link that opens the whole
day in Google Maps, beside "Hide map" (without a key, only that link is shown). The Places page shows the places matching
the filters on a map (`src/pages/trip/places/PlacesMap.tsx`, no routes): filled calendar markers for places used
in a day, dashed heart markers for the wishlist. The places used only by points of passage (`via: true` stops,
such as the stations of a change) are hidden unless the "points of passage" filter is on. Both share the collapsible card in `src/components/map/`.
It needs two build-time variables:

- `VITE_GMAPS_KEY`: a Maps JavaScript API key;
- `VITE_GMAPS_MAP_ID`: a map ID (Advanced Markers, light/dark map); Google's `DEMO_MAP_ID` is used when unset.

For local development put them in `.env.local` (git-ignored, never commit it); for the deploy add them as
repository secrets (Settings → Secrets and variables → Actions) with the same names.

To create them, in the [Google Cloud console](https://console.cloud.google.com/):

1. Create (or pick) a project and link a billing account: Google Maps Platform requires one, even within the
   free usage.
2. **Enable** the two APIs the site uses (APIs & Services → Library): **Maps JavaScript API** (the maps) and
   **Routes API** (the walk / drive / bike routes).
3. Create the key (APIs & Services → Credentials → Create credentials → API key) and restrict it as below.
4. Create the map ID (Google Maps Platform → Map management → Create map ID, type JavaScript).

The key ends up in the public JavaScript bundle, so restrict it:

- **Application restrictions**: websites, only `http://localhost:5173/*`, `http://localhost:4173/*`, the
  GitHub Pages site (`https://<user>.github.io/*`) and, for the Android app, `https://localhost/*`;
- **API restrictions**: only Maps JavaScript API and Routes API. An API must be both enabled
  in the project (step 2) and allowed here: otherwise Google refuses its requests as blocked;
- **Quotas**: set a low daily limit on these APIs (e.g. a few hundred requests a day) and a budget alert.

A change to the restrictions can take a few minutes to apply.

Routes are requested once per leg and cached in `sessionStorage`, so browsing days does not repeat requests.
Without a key (e.g. a build from a fork) there is no map at all; offline, or when the Maps script or a route
fails (e.g. quota exceeded), the page shows a short note or falls back to straight lines, and the walking
distances stay estimated (`≈`) unless set by hand in the trip.

### Place IDs

A place or accommodation with `googlePlaceId` (a `ChIJ…` id) opens its own card in Google Maps, and the
directions links use it for the origin and destination (`src/model/maps.ts`); without it Google Maps only
drops a pin on `lat`/`lng`. The site never looks the ids up: they are written in the trip, found in one of two ways.

**From a Google Maps link.** A shared place link contains `!1s0x<A>:0x<B>` (the feature id). The place ID is
the protobuf `0a 12 09 <A> 11 <B>` (`A` and `B` as little-endian 64-bit integers) in base64url without
padding; the exact coordinates are in `!3d<lat>!4d<lng>`.

**With the Places API (New).** A Text Search by name, biased towards the coordinates already in the trip:

```sh
curl -s -X POST https://places.googleapis.com/v1/places:searchText \
  -H 'Content-Type: application/json' -H "X-Goog-Api-Key: $KEY" \
  -H 'X-Goog-FieldMask: places.id,places.displayName,places.formattedAddress,places.location,places.primaryType' \
  -d '{"textQuery": "Taiyuinbyo Nikko", "languageCode": "en", "maxResultCount": 3,
       "locationBias": {"circle": {"center": {"latitude": 36.7588, "longitude": 139.5951}, "radius": 3000}}}'
```

- The key needs **Places API (New)** both enabled in the project and allowed in its API restrictions;
  otherwise Google answers `403 PERMISSION_DENIED` (`ACCESS_DENIED`). The legacy Places API and the
  Geocoding API are not needed. A separate key, used only from the command line and never put in `.env.local`,
  keeps the site key limited to the maps.
- Check every result before writing it: compare its distance from the trip coordinates, and pick by hand
  when there are several candidates (a station of two companies, the area or its information centre, the
  temple or one of its halls). A result far from the trip point means either a wrong match or wrong coordinates:
  for a station or a pier, fix `lat`/`lng`; for an area (a park, a gorge, a street), keep the chosen point.
- Local helper scripts (not in the repo, key read from `VITE_GMAPS_KEY` in `.env.local`) do this for every
  place without an id: `TRIP=<slug> node $AGENT_TMP/travel-guide-place-ids/find.mjs [<place id>]` writes the
  candidates with their distance to `results.json`, `q.mjs "<query>" <lat> <lng>` runs a single search, and
  `TRIP=<slug> node apply.mjs` writes the first candidate of each place (or the one picked by hand in the
  script) into the trip, before `lat`.

## Private trips and the Android app

A trip in a folder named `trips/private-<name>/` is git-ignored: it is never committed, so it is never in the
public repository nor on GitHub Pages (the deploy builds from the repository). It is a normal trip for
everything that runs locally: `npm run dev`, `npm run check:trips`, `npm run audio` and the Android app.

The Android app ([Capacitor](https://capacitorjs.com/), configured in `capacitor.config.json`, native project in
`android/`) wraps a local build of the site, so it carries every trip in `trips/`, private ones included, and
works offline (except the maps). Nothing is uploaded anywhere: the APK is built on your computer and installed
on your phone by hand.

The remote PDF resources (link resources whose `url` is an http(s) URL ending in `.pdf`) work offline too:
`npm run android:sync` first runs `npm run pdfs` (`scripts/download-pdfs.ts`), which downloads each of them into
`trips/<slug>/offline-pdf/<sha256 of the url>.pdf` (git-ignored, so third-party files never reach the repository
nor GitHub Pages; existing files are kept, unused ones deleted), then builds with `OFFLINE_PDFS=1`, which publishes
the downloaded file in place of the url. A failed download is only a warning: that link stays remote. The trip
files are never rewritten. In the app a PDF opens in the phone's PDF viewer (the WebView can't show one): the
native plugin `android/app/src/main/java/io/github/eomm/travelguide/PdfOpenerPlugin.java` copies it to the app
cache and opens it, and this works for the PDFs in the trip folder as well.

The APK can be built in two ways:

- **with Docker** (nothing else to install): `npm run android:apk:docker` builds the image of
  `docker/android/Dockerfile` (JDK 21 and the Android SDK command-line tools, `linux/amd64`, emulated on Apple
  silicon; the first build takes a few minutes, then it is cached) and runs Gradle in it on the repository;
- **with [Android Studio](https://developer.android.com/studio)** (Android SDK and its bundled JDK 21; outside
  Android Studio set `JAVA_HOME` to a JDK 21 and `ANDROID_HOME` to the SDK): `npm run android:apk`, or
  `npm run android:open` to run it on a device or an emulator from Android Studio.

```sh
npm run pdfs                # download the remote PDF resources for the app (also run by android:sync)
npm run android:sync        # download the PDFs, build the site with base / and copy it into android/
npm run android:apk:docker  # android:sync, then build the APK with Docker
npm run android:apk         # android:sync, then build the APK with the local Android SDK
npm run android:open        # open android/ in Android Studio
npm run android:icons       # render the launcher icons and splash screens from assets/*.svg (librsvg, ImageMagick)
```

Both write `android/app/build/outputs/apk/debug/app-debug.apk`. To install it, enable the developer options and
USB debugging on the phone, connect it, accept the "Allow USB debugging?" prompt and run
`adb install -r android/app/build/outputs/apk/debug/app-debug.apk` (`adb`: `brew install --cask
android-platform-tools`; if the phone stays `unauthorized` in `adb devices`, run `adb kill-server` and accept the
prompt again); or copy the file to the phone and open it (allow installing unknown apps). After changing a trip,
rebuild and reinstall: the app keeps its data (theme, language) across updates.

An update must be signed with the same key as the installed app, otherwise Android refuses it
(`INSTALL_FAILED_UPDATE_INCOMPATIBLE`) and the only way out is uninstalling, which deletes the app's data. The
debug APK is signed with the debug key of where it is built: `~/.android/debug.keystore` with Android Studio, the
`travel-guide-android-home` Docker volume with Docker (created on the first build; do not delete it). So always
build the same way on the same computer.

The Android back button/gesture goes back like the browser's back, and closes the app where there is nothing
to go back to (`src/native/back-button.ts`, loaded only in the app). The icon is drawn in
`assets/icon-background.svg` and `assets/icon-foreground.svg` (the layers of Android's adaptive icon: keep the
artwork inside the central circle, the launcher crops the rest).

The app is served from `https://localhost/` inside the phone's WebView: for the maps, allow
`https://localhost/*` on the Google Maps key (see Google Maps); the `VITE_GMAPS_*` variables are read from
`.env.local` at build time. The built site copied into `android/` is git-ignored, and so is the APK: build it
locally, never in CI, and do not share it, since its trips are plain JSON inside (an APK is a zip file).

## Deploy

`.github/workflows/deploy.yml` deploys to GitHub Pages on every push to `main`, after generating the missing
audio guides (the `audio` job, see Audio guides); pull requests run the same checks (lint, generated files up to
date, type check, trip checks, build) without generating or deploying. The site is served
under `/<repo name>/`, and `404.html` is a copy of `index.html` so deep links like `/<repo>/<slug>` work on reload.

One-time setup: repository Settings → Pages → Source: **GitHub Actions**.
