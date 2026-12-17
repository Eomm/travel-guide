import { Link } from 'react-router'
import { playerTrack } from '../../../audio/audio.ts'
import { PlayButton } from '../../../components/audio/AudioControls.tsx'
import { HeadphonesIcon, PlacesIcon, WarningIcon } from '../../../components/icons.tsx'
import { ItemPrice } from '../../../components/Price.tsx'
import ResourceLink from '../../../components/ResourceLink.tsx'
import { useTrip } from '../../../data/trip-context.ts'
import { type I18n, useI18n } from '../../../i18n/i18n.ts'
import { stopPriced } from '../../../model/budget.ts'
import { formatDuration } from '../../../model/format.ts'
import { type HoursProblem, hoursProblem } from '../../../model/hours.ts'
import { placeUrl } from '../../../model/maps.ts'
import CategoryBadge from '../../../components/CategoryBadge.tsx'
import type { Point } from '../../../model/points.ts'
import { placeResources } from '../../../model/resources.ts'
import type { Stop } from '../../../model/trip.gen.ts'
import styles from './StopCard.module.css'
import Markdown from '../../../components/Markdown.tsx'

function hoursText(problem: HoursProblem, t: I18n['t']): string {
  switch (problem.kind) {
    case 'closedDate': return t('hours.closedDate')
    case 'closedDay': return t('hours.closedDay')
    case 'closedAt': return t('hours.closedAt', { time: problem.time, hours: problem.ranges.join(', ') })
    case 'closesDuring': return t('hours.closesDuring', { time: problem.closes })
  }
}

/** The place is closed for (part of) the stop: icon + text, not color only. */
function HoursWarning({ problem }: { problem: HoursProblem }) {
  const { t } = useI18n()
  return (
    <p className={styles.warning}>
      <WarningIcon />
      {hoursText(problem, t)}
    </p>
  )
}

interface Props {
  stop: Stop
  point: Point
  /** Date of the day, for the opening hours. */
  date: string
  /** Element id, the target of the map markers. */
  id?: string
  /** Briefly highlighted after a tap on its map marker. */
  highlighted?: boolean
  /** Position in the day, the same number as its map marker. */
  number?: number
  /** Centers the day map on the stop: the number becomes a button. */
  onShowOnMap?: () => void
}

export default function StopCard({ stop, point, date, id, highlighted, number, onShowOnMap }: Props) {
  const { slug, trip } = useTrip()
  const { lang, t } = useI18n()
  const place = trip.places.find((p) => p.id === stop.placeId)
  const reservation = trip.logistics?.reservations?.find((r) => r.id === stop.bookedId)
  const priced = stopPriced(stop, trip)
  const maps = placeUrl(point)
  const hours = place?.openingHours && hoursProblem(place.openingHours, date, stop.time, stop.durationMin)
  // the audio of the stop itself; the place tracks are on the place page, linked below
  const placeTracks = place?.audio?.filter((track) => track.src).length ?? 0
  const resources = placeResources(trip, place?.id)
  const tracks = (stop.audio ?? []).map((track) => playerTrack(track, slug, point.name, trip.trip.title)).filter((track) => !!track)
  return (
    <article id={id} className={highlighted ? `${styles.card} ${styles.highlighted}` : styles.card}>
      {number !== undefined && (onShowOnMap ? (
        <button type="button" className={`${styles.number} ${styles.numberButton}`} onClick={onShowOnMap}
          aria-label={t('itinerary.showOnMap', { number, name: point.name })}>
          {number}
        </button>
      ) : <span className={styles.number}>{number}</span>)}
      {/* time and name on one line, like a departure board; the stay on the right, in the column of the travel durations */}
      <div className={styles.head}>
        {/* first: they float right, in the column of the travel durations and directions (TravelLeg), and only
            the first lines of a long name wrap beside them */}
        {stop.durationMin !== undefined && <span className={styles.duration}>{formatDuration(stop.durationMin, lang)}</span>}
        {maps && (
          <a className={styles.mapLink} href={maps} target="_blank" rel="noreferrer"
            aria-label={t('itinerary.mapsOf', { name: point.name })} title={t('itinerary.maps')}>
            <PlacesIcon />
          </a>
        )}
        <h2 className={styles.name}>
          {stop.time && <span className={styles.time}>{stop.time}</span>}{' '}
          {place ? <Link to={`/${slug}/places/${encodeURIComponent(place.id)}`}>{point.name}</Link> : point.name}
        </h2>
      </div>
      {(place?.category || place?.description) && (
        <p className={styles.description}>
          {place.category && <CategoryBadge className={styles.category} category={place.category} />}
          {place.description && <Markdown inline text={place.description} />}
        </p>
      )}
      {priced?.price !== undefined && (
        <p className={styles.meta}>
          <ItemPrice item={priced} />
        </p>
      )}
      {hours && <HoursWarning problem={hours} />}
      {reservation && (
        <p className={styles.booking}>
          <span className={styles.badge}>{t('itinerary.booked')}</span>
          {reservation.title}
          {reservation.time && reservation.time !== stop.time && <span>{reservation.time}</span>}
        </p>
      )}
      {stop.notes && <Markdown className={styles.notes} text={stop.notes} />}
      {stop.tasks && stop.tasks.length > 0 && (
        <section className={styles.tasks} aria-label={t('itinerary.tasks')}>
          <h3 className={styles.tasksTitle}>{t('itinerary.tasks')}</h3>
          <ul className={styles.taskList}>
            {stop.tasks.map((task, i) => (
              <li key={i} className={styles.task}>
                <p className={styles.taskLine}>
                  {task.url ? <a href={task.url} target="_blank" rel="noreferrer">{task.title}</a> : task.title}
                  <ItemPrice item={task} />
                </p>
                {task.notes && <Markdown className={styles.notes} text={task.notes} />}
              </li>
            ))}
          </ul>
        </section>
      )}
      {tracks.map((track) => (
        <PlayButton key={track.src} track={track} className={styles.audio}>
          {track.title}
        </PlayButton>
      ))}
      {place && placeTracks > 0 && (
        <Link className={styles.maps} to={{ pathname: `/${slug}/places/${encodeURIComponent(place.id)}`, hash: 'audio' }}
          aria-label={t('itinerary.audioGuidesOf', { name: point.name })}>
          <HeadphonesIcon />
          {placeTracks === 1 ? t('itinerary.audioGuides.one') : t('itinerary.audioGuides.other', { count: placeTracks })}
        </Link>
      )}
      {resources.map((resource) => (
        <ResourceLink key={resource.id} resource={resource} className={styles.maps} />
      ))}
    </article>
  )
}
