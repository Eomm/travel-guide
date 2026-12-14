// Transports of the logistics and the itinerary travels that use them (`travel.transportId`).
import type { Transport, Travel, Trip } from './trip.gen.ts'

/** The days a transport can be used on: a pass's validity, else the dates of departure and arrival. */
export function transportDates(transport: Transport): { from: string; to: string } | undefined {
  const from = transport.validFrom ?? transport.departure?.slice(0, 10)
  const to = transport.validTo ?? transport.arrival?.slice(0, 10)
  if (from === undefined && to === undefined) return undefined
  return { from: from ?? to!, to: to ?? from! }
}

/** A travel of the itinerary: the leg to a stop, or to the end of the day (`stopIndex` undefined). */
export interface TransportUse {
  date: string
  dayIndex: number
  stopIndex?: number
  travel: Travel
}

/** The travels of the itinerary that use the transport `id`, in day order. */
export function transportUses(trip: Trip, id: string): TransportUse[] {
  return trip.days.flatMap((day, dayIndex) => [
    ...day.stops.flatMap((stop, stopIndex) =>
      stop.travel?.transportId === id ? [{ date: day.date, dayIndex, stopIndex, travel: stop.travel }] : []),
    ...(day.end?.travel?.transportId === id ? [{ date: day.date, dayIndex, travel: day.end.travel }] : []),
  ])
}
