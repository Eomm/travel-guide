import { useTrip } from '../data/trip-context.ts'
import { resolveResource } from '../data/trips.ts'
import type { TripResource } from '../model/trip.gen.ts'
import { LinkIcon } from './icons.tsx'

/**
 * A trip resource as a link (name only, opened in a new tab): the Resources tab, a place, an itinerary stop.
 * Styled by the caller through `className`.
 */
export default function ResourceLink({ resource, className }: { resource: TripResource; className?: string }) {
  const { slug } = useTrip()
  switch (resource.type) {
    case 'link':
      return (
        <a className={className} href={resolveResource(slug, resource.url)} target="_blank" rel="noreferrer">
          <LinkIcon />
          {resource.name}
        </a>
      )
  }
}
