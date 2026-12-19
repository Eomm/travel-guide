import { ItemPrice } from '../../../components/Price.tsx'
import { Link } from 'react-router'
import { DirectionsIcon } from '../../../components/icons.tsx'
import { modeIcons, transportElementId, transportIcons } from '../../../components/travel-icons.ts'
import { useTrip } from '../../../data/trip-context.ts'
import { useI18n } from '../../../i18n/i18n.ts'
import { formatDuration } from '../../../model/format.ts'
import { directionsUrl } from '../../../model/maps.ts'
import type { Segment } from '../../../model/points.ts'
import { kmText } from './labels.ts'
import { legDistance, useRouteDistances } from './route-distances.ts'
import styles from './TravelLeg.module.css'
import Markdown from '../../../components/Markdown.tsx'

/** Connector row before a stop (or the end of the day): how to get there from the previous point. */
export default function TravelLeg({ leg }: { leg: Segment }) {
  const { lang, t } = useI18n()
  const { slug, trip } = useTrip()
  const { km } = useRouteDistances()
  const { travel, from, to } = leg
  const transport = travel?.transportId === undefined
    ? undefined
    : trip.logistics?.transports?.find((tr) => tr.id === travel.transportId)
  const TransportIcon = transportIcons[transport?.type ?? 'other']
  const distance = legDistance(leg, km)
  const directions = from && directionsUrl(from, to, travel?.mode)
  if (!travel && !directions) return null
  const Icon = modeIcons[travel?.mode ?? 'other']
  const mode = travel && t(`itinerary.mode.${travel.mode}`)
  const stations = travel?.from || travel?.to ? `${travel.from ?? '…'} → ${travel.to ?? '…'}` : undefined
  const directionsLink = directions && (
    <a className={styles.directions} href={directions} target="_blank" rel="noreferrer"
      aria-label={t('itinerary.directionsTo', { name: to.name })} title={t('itinerary.directions')}>
      <DirectionsIcon />
    </a>
  )
  return (
    // the mode draws the segment of the day line: dotted on foot or by bike, solid on a vehicle
    <div className={styles.leg} data-mode={travel?.mode ?? 'other'}>
      <span className={styles.icon}>
        <Icon />
      </span>
      <div className={styles.body}>
        {travel && (
          /* what to take, and for how long: the duration lines up on the right, a column down the day */
          <p className={styles.head}>
            {travel.line ? (
              <span className={styles.title}>
                <span className={styles.visuallyHidden}>{mode}: </span>
                {travel.line}
              </span>
            ) : <span className={styles.title}>{mode}</span>}
            {travel.durationMin !== undefined && <span className={styles.duration}>{formatDuration(travel.durationMin, lang)}</span>}
          </p>
        )}
        {(stations || distance || travel?.price !== undefined || directionsLink) && (
          <p className={styles.facts}>
            {stations && <span className={styles.stations}>{stations}</span>}
            {distance && <span>{kmText(distance, lang, t)}</span>}
            {travel && <ItemPrice item={travel} />}
            {directionsLink}
          </p>
        )}
        {transport && (
          /* the price of the transport, faded for reference: it is counted once, in the logistics, not in the day */
          <p className={styles.transportRow}>
            <Link className={styles.transport} to={`/${slug}/logistics#${transportElementId(transport.id)}`}
              aria-label={t('itinerary.transportOf', { name: transport.title })}>
              <TransportIcon />
              {transport.title}
            </Link>
            <ItemPrice item={transport} reference />
          </p>
        )}
        {travel?.notes && <Markdown className={styles.notes} text={travel.notes} />}
      </div>
    </div>
  )
}
