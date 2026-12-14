// Budget rules from schema/README.md ("Budget rules"). All amounts are in trip.currency and, unless a name says
// otherwise, per person: a price with `priceFor: 'group'` is divided by `trip.travelers`.
import { dayEndPoint, stopPoint } from './points.ts'
import type { Day, PriceFor, Stop, Travel, Trip } from './trip.gen.ts'

/** Anything with a price: a place, stop, task, travel leg, accommodation, transport or reservation. */
export interface Priced {
  price?: number
  priceFor?: PriceFor
}

/** How many people the trip is for (`trip.travelers`, default 1). */
export const travelers = (trip: Trip): number => trip.trip.travelers ?? 1

/** The price of `item` for one person; undefined when it has no price. */
export function perPerson(item: Priced | undefined, trip: Trip): number | undefined {
  if (item?.price === undefined) return undefined
  return item.priceFor === 'group' ? item.price / travelers(trip) : item.price
}

/** The priced item that sets the stop cost: the booked reservation, else the stop, else its place. */
export function stopPriced(stop: Stop, trip: Trip): Priced | undefined {
  const reservation = trip.logistics?.reservations?.find((r) => r.id === stop.bookedId)
  if (reservation?.price !== undefined) return reservation
  if (stop.price !== undefined) return stop
  return trip.places.find((p) => p.id === stop.placeId)
}

/** Per person: price of the booked reservation, else the stop price, else the place price; undefined when unknown. */
export const stopCost = (stop: Stop, trip: Trip): number | undefined => perPerson(stopPriced(stop, trip), trip)

const sum = (values: (number | undefined)[]) => values.reduce<number>((total, value) => total + (value ?? 0), 0)

/** Per person: sum of the prices of the stop tasks; tasks without a price count as free. */
export const tasksCost = (stop: Stop, trip: Trip): number => sum((stop.tasks ?? []).map((task) => perPerson(task, trip)))

export interface DayCost {
  stops: number
  /** The tasks of the stops. */
  tasks: number
  travel: number
  total: number
}

/** Per person: stops, their tasks and travel of one day, including the travel to the end of the day. */
export function dayCost(day: Day, trip: Trip): DayCost {
  const stops = sum(day.stops.map((stop) => stopCost(stop, trip)))
  const tasks = sum(day.stops.map((stop) => tasksCost(stop, trip)))
  const travel = sum([...day.stops.map((stop) => stop.travel), day.end?.travel].map((leg) => perPerson(leg, trip)))
  return { stops, tasks, travel, total: stops + tasks + travel }
}

export interface TripCost {
  days: number
  accommodations: number
  transports: number
  /** Reservations not referenced by any stop (the others are counted in their stop). */
  reservations: number
  total: number
}

/** Per person; multiply by `travelers(trip)` for the whole group. */
export function tripCost(trip: Trip): TripCost {
  const { accommodations = [], transports = [], reservations = [] } = trip.logistics ?? {}
  const booked = new Set(trip.days.flatMap((day) => day.stops.map((stop) => stop.bookedId)))
  const cost = {
    days: sum(trip.days.map((day) => dayCost(day, trip).total)),
    accommodations: sum(accommodations.map((a) => perPerson(a, trip))),
    transports: sum(transports.map((t) => perPerson(t, trip))),
    reservations: sum(reservations.filter((r) => !booked.has(r.id)).map((r) => perPerson(r, trip))),
  }
  return { ...cost, total: cost.days + cost.accommodations + cost.transports + cost.reservations }
}

export interface MissingPrice {
  date: string
  time?: string
  /** The stop, or the end of the day. */
  name: string
  /** Set when the travel leg to reach `name` has no price; undefined when the stop cost is unknown. */
  leg?: Travel['mode']
}

/** A non-walk leg without a price, and not on a transport of the logistics (a pass: its price is there). */
const unpricedLeg = (travel?: Travel) =>
  travel && travel.mode !== 'walk' && travel.price === undefined && travel.transportId === undefined

/**
 * Unknown costs, so the total is a lower bound: stops without a cost and non-walk legs (end of day too) without a price
 * nor a transport.
 * A stop with tasks is not one: what it costs is in its tasks (a task without a price is free).
 */
export function missingPrices(trip: Trip): MissingPrice[] {
  return trip.days.flatMap((day) => {
    const missing = day.stops.flatMap((stop) => {
      const item = { date: day.date, time: stop.time, name: stopPoint(stop, trip).name }
      const found: MissingPrice[] = []
      if (unpricedLeg(stop.travel)) found.push({ ...item, leg: stop.travel?.mode })
      // a point of passage (a station) costs nothing of its own
      if (stopCost(stop, trip) === undefined && !stop.tasks?.length && !stop.via) found.push(item)
      return found
    })
    if (unpricedLeg(day.end?.travel)) {
      const name = dayEndPoint(day, trip)?.point.name ?? ''
      missing.push({ date: day.date, time: day.end?.time, name, leg: day.end?.travel?.mode })
    }
    return missing
  })
}
