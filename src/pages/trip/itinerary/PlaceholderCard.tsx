import { PlusIcon } from '../../../components/icons.tsx'
import Markdown from '../../../components/Markdown.tsx'
import { ItemPrice } from '../../../components/Price.tsx'
import { useI18n } from '../../../i18n/i18n.ts'
import { formatDuration } from '../../../model/format.ts'
import type { Stop } from '../../../model/trip.gen.ts'
import styles from './PlaceholderCard.module.css'

/** `HH:MM` + minutes, on the same clock (`25:30` after midnight, like the opening hours). */
function addMinutes(time: string, minutes: number): string {
  const [h, m] = time.split(':').map(Number)
  const total = h * 60 + m + minutes
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

/**
 * A hole of the plan (`stop.placeholder`): something goes here, still to decide. Dashed and in the warning color,
 * so it stands out from the stops; not numbered, not on the map. Its price is only a hint, never counted.
 */
export default function PlaceholderCard({ stop, id }: { stop: Stop; id?: string }) {
  const { lang, t } = useI18n()
  const until = stop.time && stop.durationMin !== undefined ? addMinutes(stop.time, stop.durationMin) : undefined
  return (
    <article id={id} className={styles.card}>
      <span className={styles.marker}>
        <PlusIcon />
      </span>
      <div className={styles.head}>
        {stop.durationMin !== undefined && <span className={styles.duration}>{formatDuration(stop.durationMin, lang)}</span>}
        <p className={styles.label}>
          <span className={styles.badge}>{t('itinerary.placeholder')}</span>
          {stop.time && <span className={styles.time}>{until ? `${stop.time}–${until}` : stop.time}</span>}
        </p>
      </div>
      <h2 className={stop.title ? styles.name : `${styles.name} ${styles.empty}`}>
        {stop.title ?? t('itinerary.placeholderEmpty')}
      </h2>
      {stop.price !== undefined && (
        <p className={styles.price}>
          <ItemPrice item={stop} reference />
          <span>{t('itinerary.placeholderPrice')}</span>
        </p>
      )}
      {stop.notes && <Markdown className={styles.notes} text={stop.notes} />}
    </article>
  )
}
