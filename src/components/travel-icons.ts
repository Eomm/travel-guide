// The icon of each travel mode and transport type, shared by the itinerary, the logistics and the Planner.
import type { ComponentType } from 'react'
import type { Transport, Travel } from '../model/trip.gen.ts'
import { BikeIcon, BusIcon, CableCarIcon, CarIcon, FerryIcon, FlightIcon, RouteIcon, TicketIcon, TrainIcon, WalkIcon } from './icons.tsx'

export const travelModes: Travel['mode'][] = [
  'walk', 'train', 'subway', 'bus', 'tram', 'ferry', 'cablecar', 'taxi', 'car', 'bike', 'flight', 'other',
]

export const modeIcons: Record<Travel['mode'], ComponentType> = {
  walk: WalkIcon,
  train: TrainIcon,
  subway: TrainIcon,
  tram: TrainIcon,
  bus: BusIcon,
  ferry: FerryIcon,
  cablecar: CableCarIcon,
  taxi: CarIcon,
  car: CarIcon,
  bike: BikeIcon,
  flight: FlightIcon,
  other: RouteIcon,
}

export const transportIcons: Record<Transport['type'], ComponentType> = {
  flight: FlightIcon,
  train: TrainIcon,
  bus: BusIcon,
  ferry: FerryIcon,
  car: CarIcon,
  pass: TicketIcon,
  other: RouteIcon,
}

/** The element id of a transport card on the Logistics page, the target of the itinerary links. */
export const transportElementId = (id: string) => `transport-${id}`
