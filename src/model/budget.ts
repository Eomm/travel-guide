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

/**
 * The priced item that sets the stop cost: the booked reservation, else the stop, else its place. None for a
 * placeholder: its price is only a hint, never counted.
 */
export function stopPriced(stop: Stop, trip: Trip): Priced | undefined {
  if (stop.placeholder) return undefined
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

export type CostCategory = 'activities' | 'tasks' | 'travel' | 'accommodations' | 'transports' | 'reservations'

/** One record that adds up to a category of the budget, per person. */
export interface CostItem {
  /** Stable within the trip (stop id, else its position; logistics id): remembers an exclusion from the totals. */
  key: string
  category: CostCategory
  amount: number
  /** The stop, task, accommodation, transport or reservation; for a travel leg, where it goes. */
  name: string
  /** The day of the itinerary it belongs to; for the logistics, when it starts. */
  date?: string
  time?: string
  /** A travel leg: how, and on which line. */
  mode?: Travel['mode']
  line?: string
  /** A stop with a reservation (`bookedId`): its title. */
  booked?: string
  /** A task: the stop it belongs to. */
  stop?: string
  /** An item of the logistics: its kind and id. */
  logistics?: { kind: 'accommodation' | 'transport' | 'reservation'; id: string }
}

/**
 * Every record with a cost, by the same rules as `dayCost` and `tripCost`: the items of a category add up to its
 * total. Free ones (no price, or 0) are left out. In trip order: days first, then the logistics by date.
 */
export function costItems(trip: Trip): CostItem[] {
  const items: CostItem[] = []
  const logistics: CostItem[] = []
  const add = (item: Omit<CostItem, 'amount'>, amount: number | undefined, to = items) => {
    if (amount) to.push({ ...item, amount })
  }
  for (const day of trip.days) {
    const { date } = day
    day.stops.forEach((stop, i) => {
      const name = stopPoint(stop, trip).name
      const key = `${date}/${stop.id ?? i + 1}`
      const travel = stop.travel
      if (travel) {
        add({ key: `${key}/travel`, category: 'travel', name, date, time: stop.time, mode: travel.mode, line: travel.line }, perPerson(travel, trip))
      }
      const booked = trip.logistics?.reservations?.find((r) => r.id === stop.bookedId)?.title
      add({ key, category: 'activities', name, date, time: stop.time, booked }, stopCost(stop, trip))
      stop.tasks?.forEach((task, j) => {
        add({ key: `${key}/task-${j + 1}`, category: 'tasks', name: task.title, date, time: stop.time, stop: name }, perPerson(task, trip))
      })
    })
    const end = day.end?.travel
    if (end) {
      const name = dayEndPoint(day, trip)?.point.name ?? ''
      add({ key: `${date}/end/travel`, category: 'travel', name, date, time: day.end?.time, mode: end.mode, line: end.line }, perPerson(end, trip))
    }
  }
  const { accommodations = [], transports = [], reservations = [] } = trip.logistics ?? {}
  const booked = new Set(trip.days.flatMap((day) => day.stops.map((stop) => stop.bookedId)))
  // a LocalDateTime is `YYYY-MM-DDTHH:MM`
  const dateOf = (value?: string) => value?.slice(0, 10)
  const timeOf = (value?: string) => value?.slice(11, 16) || undefined
  for (const a of accommodations) {
    add({ key: `accommodation/${a.id}`, category: 'accommodations', name: a.name, date: dateOf(a.checkIn), logistics: { kind: 'accommodation', id: a.id } }, perPerson(a, trip), logistics)
  }
  for (const t of transports) {
    add({
      key: `transport/${t.id}`, category: 'transports', name: t.title, date: dateOf(t.departure) ?? t.validFrom, time: timeOf(t.departure),
      logistics: { kind: 'transport', id: t.id },
    }, perPerson(t, trip), logistics)
  }
  for (const r of reservations.filter((r) => !booked.has(r.id))) {
    add({ key: `reservation/${r.id}`, category: 'reservations', name: r.title, date: r.date, time: r.time, logistics: { kind: 'reservation', id: r.id } }, perPerson(r, trip), logistics)
  }
  logistics.sort((a, b) => (a.date ?? '\uffff').localeCompare(b.date ?? '\uffff') || (a.time ?? '').localeCompare(b.time ?? ''))
  return [...items, ...logistics]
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
      // a point of passage (a station) costs nothing of its own; a placeholder is listed by the checks instead
      if (stopCost(stop, trip) === undefined && !stop.tasks?.length && !stop.via && !stop.placeholder) found.push(item)
      return found
    })
    if (unpricedLeg(day.end?.travel)) {
      const name = dayEndPoint(day, trip)?.point.name ?? ''
      missing.push({ date: day.date, time: day.end?.time, name, leg: day.end?.travel?.mode })
    }
    return missing
  })
}
