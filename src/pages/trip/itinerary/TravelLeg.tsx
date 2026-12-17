import { ItemPrice } from '../../../components/Price.tsx'
import { Link } from 'react-router'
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
  return (
    // the mode draws the segment of the day line: dotted on foot or by bike, solid on a vehicle
    <div className={styles.leg} data-mode={travel?.mode ?? 'other'}>
      <span className={styles.icon}>
        <Icon />
      </span>
      <div className={styles.body}>
        {travel && (
          <p className={styles.facts}>
            <strong>{t(`itinerary.mode.${travel.mode}`)}</strong>
            {travel.line && <span>{travel.line}</span>}
            {travel.durationMin !== undefined && <span>{formatDuration(travel.durationMin, lang)}</span>}
            {distance && <span>{kmText(distance, lang, t)}</span>}
            <ItemPrice item={travel} />
          </p>
        )}
        {transport && (
          <Link className={styles.transport} to={`/${slug}/logistics#${transportElementId(transport.id)}`}
            aria-label={t('itinerary.transportOf', { name: transport.title })}>
            <TransportIcon />
            {transport.title}
          </Link>
        )}
        {travel?.notes && <Markdown className={styles.notes} text={travel.notes} />}
      </div>
      {directions && (
        <a className={styles.directions} href={directions} target="_blank" rel="noreferrer"
          aria-label={t('itinerary.directionsTo', { name: to.name })}>
          {t('itinerary.directions')}
        </a>
      )}
    </div>
  )
}
