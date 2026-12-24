// Resolves the points of a day (start, stops, end) to a name and coordinates, for links, routes and maps.
import { type LegDistance, legDistanceKm } from './geo.ts'
import type { MapPoint } from './maps.ts'
import type { Accommodation, Day, DayEnd, DayStart, Stop, Travel, Trip } from './trip.gen.ts'

export interface Point extends MapPoint {
  name: string
}

const findPlace = (trip: Trip, id?: string) => (id === undefined ? undefined : trip.places.find((p) => p.id === id))

const findAccommodation = (trip: Trip, id?: string) =>
  id === undefined ? undefined : trip.logistics?.accommodations?.find((a) => a.id === id)

/** An accommodation, with the coordinates of its catalog place as a fallback. */
export function accommodationPoint(accommodation: Accommodation, trip: Trip): Point {
  const place = findPlace(trip, accommodation.placeId)
  return {
    name: accommodation.name,
    lat: accommodation.lat ?? place?.lat,
    lng: accommodation.lng ?? place?.lng,
    googlePlaceId: accommodation.googlePlaceId ?? place?.googlePlaceId,
  }
}

/** A stop: its title wins over the place name; coordinates come from the place. */
export function stopPoint(stop: Stop, trip: Trip): Point {
  const place = findPlace(trip, stop.placeId)
  return { name: stop.title ?? place?.name ?? '', lat: place?.lat, lng: place?.lng, googlePlaceId: place?.googlePlaceId }
}

/** Whether a day start or end says where it is; without a location it only sets the time (and notes, travel). */
export const hasLocation = (point: DayStart | DayEnd | undefined): boolean =>
  point !== undefined && ['placeId', 'accommodationId', 'title', 'address', 'lat', 'lng'].some((key) => key in point)

/** An explicit day start or end: place, else accommodation, else the free point. */
export function startPoint(start: DayStart | DayEnd, trip: Trip): Point {
  const place = findPlace(trip, start.placeId)
  const stay = findAccommodation(trip, start.accommodationId)
  const base: MapPoint = place ?? (stay ? accommodationPoint(stay, trip) : {})
  return {
    name: place?.name ?? stay?.name ?? start.title ?? start.address ?? '',
    lat: start.lat ?? base.lat,
    lng: start.lng ?? base.lng,
    googlePlaceId: base.googlePlaceId,
  }
}

/** The accommodation of the night before `day`: checkIn < day.date <= checkOut (date parts). */
export function previousNightStay(day: Day, trip: Trip): Accommodation | undefined {
  return trip.logistics?.accommodations?.find(
    (a) => a.checkIn.slice(0, 10) < day.date && day.date <= a.checkOut.slice(0, 10),
  )
}

export interface DayStartPoint {
  point: Point
  /** Planned departure time (`day.start.time`), also when the place is the default one. */
  time?: string
  /** True when inferred from the previous night's accommodation (`day.start` without a location). */
  fromStay: boolean
}

/** Where the day starts: `day.start`, else the previous night's accommodation, else undefined. */
export function dayStartPoint(day: Day, trip: Trip): DayStartPoint | undefined {
  if (day.start && hasLocation(day.start)) return { point: startPoint(day.start, trip), time: day.start.time, fromStay: false }
  const stay = previousNightStay(day, trip)
  return stay && { point: accommodationPoint(stay, trip), time: day.start?.time, fromStay: true }
}

/**
 * The expected departure from the start when `day.start.time` is not set: the time of the first stop with a
 * time, minus the travel durations up to it (through the points of passage). Undefined when one is missing.
 */
export function estimatedDeparture(day: Day): string | undefined {
  // a placeholder is not reached by a travel: it is left out of the way to the first stop
  const stops = day.stops.filter((stop) => !stop.placeholder)
  const index = stops.findIndex((stop) => stop.time !== undefined)
  if (index < 0) return undefined
  let minutes = 0
  for (const stop of stops.slice(0, index + 1)) {
    if (stop.travel?.durationMin === undefined) return undefined
    minutes += stop.travel.durationMin
  }
  const first = stops[index]
  const [h, m] = first.time!.split(':').map(Number)
  const total = h * 60 + m - minutes
  if (total < 0) return undefined
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

/** A move between two points of a day. */
export interface Segment {
  travel?: Travel
  /** The previous point; undefined when the day has nothing before it. */
  from?: Point
  to: Point
  distance?: LegDistance
}

export interface Leg extends Segment {
  stop: Stop
  /** The previous point (day start or previous stop); undefined for the first stop of a day without a start. */
  from?: Point
}

/**
 * Each stop with the point it is reached from. A placeholder (`stop.placeholder`) is nowhere yet: the stop after it
 * is reached from the point before it.
 */
export function dayLegs(day: Day, trip: Trip): Leg[] {
  let from = dayStartPoint(day, trip)?.point
  return day.stops.map((stop) => {
    const to = stopPoint(stop, trip)
    const leg = { stop, travel: stop.travel, from, to, distance: legDistanceKm(from, to, stop.travel) }
    if (!stop.placeholder) from = to
    return leg
  })
}

/** The accommodation of the night of `day`: checkIn <= day.date < checkOut (date parts). */
export function nightStay(day: Day, trip: Trip): Accommodation | undefined {
  return trip.logistics?.accommodations?.find(
    (a) => a.checkIn.slice(0, 10) <= day.date && day.date < a.checkOut.slice(0, 10),
  )
}

export interface DayEndPoint {
  point: Point
  time?: string
  /** `day.end`, the accommodation of that night, or the start of the next day. */
  source: 'explicit' | 'stay' | 'nextStart'
}

/** Where the day ends: `day.end`, else the night's accommodation, else the next day's start, else undefined. */
export function dayEndPoint(day: Day, trip: Trip): DayEndPoint | undefined {
  if (day.end && hasLocation(day.end)) return { point: startPoint(day.end, trip), time: day.end.time, source: 'explicit' }
  const time = day.end?.time
  const stay = nightStay(day, trip)
  if (stay) return { point: accommodationPoint(stay, trip), time, source: 'stay' }
  const next = trip.days[trip.days.indexOf(day) + 1]
  const nextStart = next && next.date > day.date ? dayStartPoint(next, trip) : undefined
  return nextStart && { point: nextStart.point, time, source: 'nextStart' }
}

/** Same coordinates, or same name when neither has coordinates. */
export const samePoint = (a: Point, b: Point) =>
  a.lat === b.lat && a.lng === b.lng && (a.lat !== undefined || (a.name !== '' && a.name === b.name))

export interface EndLeg extends Segment {
  end: DayEndPoint
}

/**
 * From the last stop (or the start, for a day without stops) to the end of the day, with `day.end.travel`.
 * Undefined without an end, or when the end is the same point it comes from.
 */
export function dayEndLeg(day: Day, trip: Trip): EndLeg | undefined {
  const end = dayEndPoint(day, trip)
  if (!end) return undefined
  const last = day.stops.filter((stop) => !stop.placeholder).at(-1)
  const from = last ? stopPoint(last, trip) : dayStartPoint(day, trip)?.point
  if (from && samePoint(from, end.point)) return undefined
  const travel = day.end?.travel
  return { end, travel, from, to: end.point, distance: legDistanceKm(from, end.point, travel) }
}

/** The number of each stop of a day in the itinerary and on the map; undefined for the points of passage and the placeholders. */
export function stopNumbers(day: Day): (number | undefined)[] {
  let n = 0
  return day.stops.map((stop) => (stop.via || stop.placeholder ? undefined : ++n))
}

/** The placeholders of a day: the holes of the plan still to fill. */
export const placeholderCount = (day: Day): number => day.stops.filter((stop) => stop.placeholder).length
