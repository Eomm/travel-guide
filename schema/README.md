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
| `days[]` | `date`, optional `start` point, ordered `stops[]`, optional `end` point. A stop references a place (`placeId`), is a free `title`, or is a `placeholder` still to fill (see below); `travel` describes how to get there from the previous stop (or from `start`), and `travel.transportId` links it to a transport of the logistics (e.g. a pass); `bookedId` links it to a reservation; `tasks` lists things to do there (see below) |
| `logistics` | `accommodations[]`, `transports[]` (flights, trains, passes), `reservations[]`, `todos[]` (things to do before the trip, see below) |
| `resources[]` | Reference material (maps, documents), listed in the Resources tab. `type` says the kind of resource; `placeIds` links it to places (see below) |

Resources:
- Every resource has an `id`, a `type` and the fields of that type. The only type for now is `link`: `name` (the
  link text), `url` (an http(s) URL, or a file in the trip folder such as `docs/metro-map.pdf`, published with the
  trip), an optional `description` (what it contains) and optional `placeIds`.
  In the Android app a remote PDF `url` (http(s), path ending in `.pdf`) is downloaded at build time and opened
  offline in the phone's PDF viewer (see README "Private trips and the Android app").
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

Things to do before the trip:
- `logistics.todos[]` is the checklist of what to sort out before leaving: book, buy, apply for. Each one has an
  `id`, a `title` and optional `done` (default `false`), `due` (the date by which to do it) and `outcome` (how it
  went, or notes; Markdown).
- The Logistics tab lists them first, in the order of the file, with the done count; a `due` date already past on
  an open one is marked overdue. An open one with a `due` date has an "Add to calendar" link: a Google Calendar
  all-day event on that date, with the trip title and the `outcome` as its description. The trip list shows the count on the trip card until the trip starts.
- A todo can be ticked or unticked on the site: the choice is saved on that device only (`localStorage`,
  `travel-guide.todos.<slug>`), and the file does not change. Set `done` in the file to share it; once the file
  agrees with the device, the saved tick is dropped. The `outcome` is written only in the file.

```json5
todos: [
  { id: 'passport', title: 'Check the passport expiry', done: true, outcome: 'Valid until 2031.' },
  { id: 'esim', title: 'Buy a data eSIM', due: '2027-04-05' },
],
```

Start and end of a day:
- `start` (place, accommodation or free point with `lat`/`lng`) defaults to the accommodation of the previous night.
  Its `time` is the planned departure. A `start` with no place, accommodation or point keeps the default place
  and sets only the `time` and `notes`: `start: { time: '08:00' }` leaves the hotel at 8. Without a `time`, the
  itinerary shows an estimate (`≈`): the time of the first stop with a time minus the durations of the travels
  up to it (through the points of passage).
- `end` takes the same targets plus an arrival `time` and a `travel` (how to get there from the last stop, or from
  the start when there are no stops). It defaults to the accommodation of that night (check-in date ≤ day date <
  check-out date), else the start of the next day; the last day has no default. It is not shown when it is the
  same point as the last stop. Like `start`, an `end` without a place only sets the `time`, `notes` and `travel`
  of the default end.

Trips with changes (points of passage):
- A trip with changes of mode (a train, a walk to the ropeway, the ropeway) is split at the stations: each
  station is a stop with `via: true`, usually on a catalog place with coordinates, and each travel reaches the
  next point. So every travel has its own directions and its own line on the map (a real walking route for a walk).
- A point of passage is not numbered, needs no `time`, and is shown as a small "Change" row; it is not counted
  among the stops of the day nor listed among the missing prices, and has no opening-hours warnings.
- `cablecar` is the mode of ropeways and funiculars. Google Maps can't route `cablecar`, `flight` and `other`:
  those travels have no directions link (it would suggest driving), only the map link of the points.

```json5
{ placeId: 'onomichi-station', via: true, travel: { mode: 'train', line: "JR San'yō Line", durationMin: 85, price: 1520 } },
{ placeId: 'senkoji-ropeway-sanroku', via: true, travel: { mode: 'walk', durationMin: 15 } },
{ id: 'd5-park', time: '10:00', placeId: 'senkoji-park', travel: { mode: 'cablecar', line: 'Senkōji Ropeway', durationMin: 10, price: 500 } },
```

Placeholders (holes of the plan):
- A stop with `placeholder: true` says "something goes here, still to decide". It may have a `title` (a hint:
  "Lunch around Shibuya"), `time`, `durationMin`, `price` and `notes`; `{ placeholder: true }` alone is enough. It
  can't have `placeId`, `via`, `bookedId`, `travel`, `tasks` or `audio`: it is nowhere yet.
- The itinerary shows it as a dashed card in the warning color, with "To decide", the time range (`time` to
  `time` + `durationMin`) and the hint. It is not numbered, not on the map nor in the route of the day, and has no
  travel: the stop after it is reached from the point before it (so is the end of the day). The day tabs mark the
  days with placeholders, and the day recap counts them (not among the stops).
- Its `price` is shown, faded, as an estimate, and never counted: not in the day, trip or budget totals, nor
  among the missing prices.
- Its `time` takes part in the order of the stop times. `npm run check:trips` lists every placeholder as a
  warning. When decided, drop the flag and set `placeId` or `title` (and the `travel` to reach it).

```json5
{ id: 'd6-tbd', placeholder: true, time: '14:00', durationMin: 45, title: 'Un dolce o un caffè a Kure', price: 700 },
```

Transports used by the itinerary:
- `travel.transportId` (a stop's travel, or `end.travel`) points to `logistics.transports[].id`: the pass, train
  or flight used for that move. The itinerary leg links to the transport and shows its price, faded, for reference
  (it is counted once, in the logistics, not in the day), and the transport card in the
  Logistics tab says in how many moves (and on which days) it is used.
- The transport price stays in the logistics: the travel `price` is only what is paid on top (e.g. a tram not
  covered by the pass). A non-walk leg with a transport and no price is not listed among the missing prices.

```json5
transports: [{ id: 'kansai-pass', type: 'pass', title: 'Kansai-Hiroshima Area Pass', validFrom: '2027-04-03', validTo: '2027-04-07', price: 17000 }],
// …
travel: { mode: 'train', line: 'JR Sagano Line', durationMin: 25, transportId: 'kansai-pass' },
```

Markdown:
- Text fields (`notes`, `info`, `tip`, `directions`, `transcript`, `trip.description`, resource `description`)
  accept a small Markdown subset: `**bold**`, `*italic*` or `_italic_`, `` `code` ``, `[text](https://…)` (only
  http(s) and mailto links), lists (lines starting with `- `, `* ` or `1. `), a blank line between paragraphs and
  a single newline as a line break. Headings, images and HTML are shown as plain text.
- The place `description` (one line) accepts the inline part only (bold, italic, code, links).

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
transit; taxi/car → driving; bike → bicycling; cablecar/flight/other → straight line). A leg without `travel` is drawn as a straight line.

A travel names the service in `line` and the stations in `from` (where you get on) and `to` (where you get
off): the itinerary shows the line, then `from → to` with the distance and price, and the duration on the right.
Keep the stations out of `line`; a change of line is a point of passage (`via: true`), not a `+` in `line`.

```json5
travel: { mode: 'train', line: 'JR Yamanote Line', from: 'Shinagawa', to: 'Okachimachi', durationMin: 40, price: 210 },
```

The day recap shows the walking km: the sum of `distanceKm` of the `walk` legs, the leg to the `end` included.
When `distanceKm` is missing, the build computes it from the route service, or from the straight-line distance × 1.3 as a fallback.

## Checks done by the build (not expressible in JSON Schema)

Errors:
1. `id`s are unique within places, within all stops, within each logistics list (todos included), and within resources.
2. Every `placeId`, `accommodationId`, `bookedId`, `travel.transportId` and resource `placeIds` entry points to
   an existing item (`start` and `end` included).
3. A reservation is referenced by at most one stop; the stop's day `date` equals the reservation `date`, and
   the stop `time` equals the reservation `time` when set.
4. Day dates are unique, in order, and inside `trip.startDate`..`trip.endDate`; `endDate >= startDate`.
5. Stop times within a day are ascending and not before `start.time`; `end.time`, when set, is not before the
   last stop time (or `start.time`).
6. Relative files (`src`, `image`, `cover`, resource `url`) exist in the trip folder.

Warnings:
- a stop (from `time` for `durationMin`) outside the place's `openingHours.weekly`, or on one of its `closedDates`;
- a stop on a place whose `status` is not `open`;
- a placeholder stop (still to fill);
- a stop, `start` or explicit `end` without coordinates (it can't be placed on the map/route);
- a travel whose `transportId` is not valid on that day: outside the pass `validFrom`..`validTo`, else outside the
  dates of `departure`..`arrival`.

Run them with `npm run check:trips`: it validates every `trips/*/trip.json5` (or `.json`) against the schema,
runs the checks above and prints the errors and warnings of each trip; it exits with 1 when there is any error.
Rules 1-5 and the warnings live in `src/model/checks.ts` (shared with the app), rule 6 in `scripts/load-trips.ts`.
Notes: equal stop times are allowed and stops without `time` are skipped; opening hours are checked from the stop
`time` to `time` + `durationMin` (a range like `17:00-26:00` also covers the early hours of the next day), never
against the free-text `text` and `closures`. The same check (`src/model/hours.ts`) shows a warning on the itinerary
stop.

## Generated code

`src/model/trip.gen.ts` (TypeScript types) and `src/model/validate-trip.gen.js` (a precompiled Ajv
validator) are generated from `trip.schema.json`. After changing the schema run
`npm run gen` and commit the result. In the types, `x-` keys are typed as
`` [k: `x-${string}`]: unknown ``, so typos in known keys are still type errors.

## Budget rules

Every amount is per person: a price with `priceFor: 'group'` counts as `price / trip.travelers`.
The budget page shows the per-person total and, for more than one traveler, the group total (per person ×
`travelers`); the day and logistics totals are per person too. A single group price is shown per person, followed
by the group amount (`24.000 ¥ a persona (48.000 ¥ per 2)`).
Each row of "By category" and of "By day" opens on the records that add up to it (`costItems` in `src/model/budget.ts`, by the
same rules below): stops, tasks and legs with their day and time, the logistics by date; free ones are left out.
A stop with a `bookedId` shows "Booked" and the title of the reservation, where its price comes from.
A record links to its day, or to the logistics. Its price is a checkbox: unchecked, the record is struck through and
left out of every total of the budget page (a what-if remembered on the device, per trip, in `localStorage`; the trip
file does not change, and the itinerary and logistics totals still count it). A record is the same under its category
and under its day: unchecked in one, it is unchecked in the other. "Count them all" brings them back.

Stop cost = price of the reservation in `bookedId` if it has one, else the stop `price`, else the place `price`,
each with its own `priceFor`. A placeholder costs nothing: its `price` is only shown, as an estimate.
Task cost = Σ `price` of the stop `tasks` (a task without a price is free); it is added to the stop cost, not
replaced by it, and shown as its own category ("Tasks").

Trip total = Σ stop cost + Σ task cost + Σ `travel.price` + Σ accommodation price + Σ transport price
+ Σ price of reservations not referenced by any stop.
Per-day totals use the stops, tasks and travel of that day, `end.travel.price` included (it is part of the trip total too).
A stop with an unknown cost is listed among the missing prices, unless it has tasks (its cost is in them); so is
a non-walk leg without a price, unless it uses a transport of the logistics (`transportId`).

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
