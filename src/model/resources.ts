import type { Trip, TripResource } from './trip.gen.ts'

// Two meanings of "resource" here: a file reference (`cover`, `image`, audio `src`, a link `url`: a URL or a path
// in the trip folder) and the trip `resources[]` (maps, documents: the Resources tab), see placeResources.

/** A resource is an absolute http(s) URL or a path relative to the trip folder. */
export const isRelativeResource = (resource: string) => !/^https?:\/\//i.test(resource)

/** Every file reference (`cover`, `image`, audio `src`, resource `url`) of a trip with its path in the file. */
export function tripResources(trip: Trip): { path: (string | number)[]; resource: string }[] {
  const found: { path: (string | number)[]; resource: string }[] = []
  const add = (resource: string | undefined, ...path: (string | number)[]) => {
    if (resource !== undefined) found.push({ path, resource })
  }
  add(trip.trip.cover, 'trip', 'cover')
  trip.places.forEach((place, p) => {
    add(place.image, 'places', p, 'image')
    place.audio?.forEach((track, a) => add(track.src, 'places', p, 'audio', a, 'src'))
  })
  trip.days.forEach((day, d) =>
    day.stops.forEach((stop, s) => stop.audio?.forEach((track, a) => add(track.src, 'days', d, 'stops', s, 'audio', a, 'src'))),
  )
  trip.resources?.forEach((resource, r) => add(resource.url, 'resources', r, 'url'))
  return found
}

/** The kinds of trip resources (`resources[].type`), in the order of the Resources tab. */
export const resourceTypes = ['link'] as const satisfies readonly TripResource['type'][]

/** The trip resources linked to a place, in the order of the trip file. */
export function placeResources(trip: Trip, placeId: string | undefined): TripResource[] {
  if (placeId === undefined) return []
  return (trip.resources ?? []).filter((resource) => resource.placeIds?.includes(placeId))
}
