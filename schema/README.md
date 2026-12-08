# Trip schema

`trip.schema.json` (JSON Schema 2020-12) validates one trip file: `trips/<slug>/trip.json` or `trip.json5`.
The folder name is the trip URL slug; relative paths (audio, images) are resolved from that folder.
See `trips/hiroshima-sample/trip.json5` for a complete example.

## Structure

| Key | Content |
| --- | --- |
| `schemaVersion` | Always `1` for now |
| `trip` | Title, dates, `timezone` (IANA), `currency` (ISO 4217, used by every price), optional `convertCurrency`, `travelers` (how many people, default 1), content `language` |
| `places[]` | Places catalog. Places not used by any stop form the wishlist |
| `days[]` | `date`, optional `start` point, ordered `stops[]`, optional `end` point. A stop references a place (`placeId`) or is a free `title`; `travel` describes how to get there from the previous stop (or from `start`); `bookedId` links it to a reservation; `tasks` lists things to do there (see below) |
| `logistics` | `accommodations[]`, `transports[]` (flights, trains, passes), `reservations[]` |
| `resources[]` | Reference material (maps, documents), listed in the Resources tab. `type` says the kind of resource; `placeIds` links it to places (see below) |

Resources:
- Every resource has an `id`, a `type` and the fields of that type. The only type for now is `link`: `name` (the
  link text), `url` (an http(s) URL, or a file in the trip folder such as `docs/metro-map.pdf`, published with the
  trip), an optional `description` (what it contains) and optional `placeIds`.
- A resource can be linked to many places and a place to many resources. The Resources tab shows every resource
  with its description and places; a place page and the itinerary stops on that place show the links only.
- The schema picks the fields from `type` (a `discriminator`); a new type is a new branch of `tripResource`.

```json5
resources: [
  {
    id: 'tokyo-metro-map', type: 'link', name: 'Tokyo subway map (PDF)',
    url: 'https://www.tokyometro.jp/station/pdf/202305/202305_number_en.pdf',
    description: 'Official map of the Tokyo Metro and Toei lines, with the station numbers.',
    placeIds: ['shinagawa-station'],
  },
],
```

Tasks of a stop:
- `tasks[]` are small things to do during a stop that are not stops of their own: buy a transport card, get a SIM,
  send the luggage to the hotel. Each one has a `title` and optional `price`, `url` (http(s)) and `notes` (Markdown).
- The itinerary lists them under the stop with their prices; there is no "done" state.

```json5
{
  id: 'd1-haneda', time: '08:00', placeId: 'haneda-t3', durationMin: 45,
  tasks: [
    { title: 'Buy a Welcome Suica', price: 2000, url: 'https://www.jreast.co.jp/multi/en/welcomesuica/' },
    { title: 'Activate the data SIM', price: 3000, notes: 'An eSIM bought before leaving works on landing.' },
  ],
},
```

Start and end of a day:
- `start` (place, accommodation or free point with `lat`/`lng`) defaults to the accommodation of the previous night.
- `end` takes the same targets plus an arrival `time` and a `travel` (how to get there from the last stop, or from
  the start when there are no stops). It defaults to the accommodation of that night (check-in date ≤ day date <
  check-out date), else the start of the next day; the last day has no default. It is not shown when it is the
  same point as the last stop.

Conventions:
- All ids are strings (`"5173"`, `"peace-museum"`).
- Dates `YYYY-MM-DD`, times `HH:MM`, date-times `YYYY-MM-DDTHH:MM` (local, in `trip.timezone`).
- Prices are plain numbers in `trip.currency`, **per person**. A price for the whole group (a hotel room, a taxi,
  a booking for two) sets `priceFor: 'group'` next to it and is split among `trip.travelers`: copy the amount
  from the booking as it is. Any object with a `price` (place, stop, task, travel, accommodation, transport,
  reservation) can set it; `priceFor: 'person'` is the default. One estimate per person is enough: put the
  differences (students, children) in `priceInfo`.

  ```json5
  trip: { /* … */ travelers: 2 },
  // a double room for the whole stay: 24000 per person
  accommodations: [{ id: 'granvia', name: 'Hotel Granvia', checkIn: '…', checkOut: '…', price: 48000, priceFor: 'group' }],
  // a taxi for both: 900 per person; a train ticket, per person
  end: { accommodationId: 'granvia', travel: { mode: 'taxi', price: 1800, priceFor: 'group' } },
  travel: { mode: 'train', price: 330 },
  ```
- `convertCurrency: { currency: 'EUR', oneEquals: 170 }` means 1 € = 170 ¥; prices are shown as `1700 ¥ (≈ 10 €)`.
- Unknown keys are rejected to catch typos. Use an `x-` prefix (e.g. `x-source`) for custom data.
- Audio: a file (`src`), or a text to read (`script`, optional `voice: 'female' | 'male'`) that `npm run audio`
  turns into `audio/tts/<hash>.mp3` with text-to-speech (see the main README). `script` is ignored when `src` is set.

## Routes and walking distance

Each day is drawn as a route: `start` → stop 1 → stop 2 … → `end`. Each leg uses the stop's `travel.mode` (the leg
to the end uses `end.travel.mode`), mapped to Google Maps travel modes (walk → walking; train/subway/bus/tram/ferry →
transit; taxi/car → driving; bike → bicycling; flight/other → straight line). A leg without `travel` is drawn as a straight line.

The day recap shows the walking km: the sum of `distanceKm` of the `walk` legs, the leg to the `end` included.
When `distanceKm` is missing, the build computes it from the route service, or from the straight-line distance × 1.3 as a fallback.

## Checks done by the build (not expressible in JSON Schema)

Errors:
1. `id`s are unique within places, within all stops, within each logistics list, and within resources.
2. Every `placeId`, `accommodationId`, `bookedId` and resource `placeIds` entry points to an existing item
   (`start` and `end` included).
3. A reservation is referenced by at most one stop; the stop's day `date` equals the reservation `date`, and
   the stop `time` equals the reservation `time` when set.
4. Day dates are unique, in order, and inside `trip.startDate`..`trip.endDate`; `endDate >= startDate`.
5. Stop times within a day are ascending; `end.time`, when set, is not before the last stop time.
6. Relative files (`src`, `image`, `cover`, resource `url`) exist in the trip folder.

Warnings:
- a stop (from `time` for `durationMin`) outside the place's `openingHours.weekly`, or on one of its `closedDates`;
- a stop on a place whose `status` is not `open`;
- a stop, `start` or explicit `end` without coordinates (it can't be placed on the map/route).

Run them with `npm run check:trips`: it validates every `trips/*/trip.json5` (or `.json`) against the schema,
runs the checks above and prints the errors and warnings of each trip; it exits with 1 when there is any error.
Rules 1-5 and the warnings live in `src/model/checks.ts` (shared with the app), rule 6 in `scripts/load-trips.ts`.
Notes: equal stop times are allowed and stops without `time` are skipped; opening hours are checked from the stop
`time` to `time` + `durationMin` (a range like `17:00-26:00` also covers the early hours of the next day), never
against the free-text `text` and `closures`. The same check (`src/model/hours.ts`) shows a warning on the itinerary
stop.

## Generated code

`src/model/trip.gen.ts` (TypeScript types) and `src/model/validate-trip.gen.js` (a precompiled Ajv validator,
so the browser doesn't compile the schema) are generated from `trip.schema.json`. After changing the schema run
`npm run gen` and commit the result. In the types, `x-` keys are typed as
`` [k: `x-${string}`]: unknown ``, so typos in known keys are still type errors.

## Budget rules

Every amount is per person: a price with `priceFor: 'group'` counts as `price / trip.travelers`.
The budget page shows the per-person total and, for more than one traveler, the group total (per person ×
`travelers`); the day and logistics totals are per person too. A single group price is shown per person, followed
by the group amount (`24.000 ¥ a persona (48.000 ¥ per 2)`).

Stop cost = price of the reservation in `bookedId` if it has one, else the stop `price`, else the place `price`,
each with its own `priceFor`.
Task cost = Σ `price` of the stop `tasks` (a task without a price is free); it is added to the stop cost, not
replaced by it, and shown as its own category ("Tasks").

Trip total = Σ stop cost + Σ task cost + Σ `travel.price` + Σ accommodation price + Σ transport price
+ Σ price of reservations not referenced by any stop.
Per-day totals use the stops, tasks and travel of that day, `end.travel.price` included (it is part of the trip total too).
A stop with an unknown cost is listed among the missing prices, unless it has tasks (its cost is in them).

## POI converter

Field mapping used by the POI converter (input: `poi_*.json`):

| POI field | schema |
| --- | --- |
| `id` (number) | `id` (string) |
| `cat`, `icon`, `stars`, `name`, `lat`, `lng` | same names (`cat` → `category`) |
| `desc` / `info` / `consiglio` | `description` / `info` / `tip` |
| `url` / `img` / `booking` | `url` / `image` / `bookingUrl` |
| `indirizzo` / `telefono` / `placeid` | `address` / `phone` / `googlePlaceId` |
| `orario` / `chiusura` | `openingHours.text` (+ parsed `weekly`) / `openingHours.closures` |
| `costo`, `costo_yen` | `priceInfo` |
| `durata` / `come_arrivare` | `visitDuration` / `directions` |
| `aperto: CLOSED_TEMPORARILY` | `status: closedTemporarily` |
| `veg`, `vegliv`, `vegcert`, `gf` | dropped (no dietary fields) |
| `pshare` | dropped (share slug) |

~92% of the `orario` strings follow the pattern `Lunedì - Domenica: dalle 10 alle 17; Martedì: chiuso`
and can be converted to `weekly` automatically; the rest keep `text` only.
