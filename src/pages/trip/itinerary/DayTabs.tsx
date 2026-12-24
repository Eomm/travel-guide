import { useEffect, useRef } from 'react'
import { NavLink } from 'react-router'
import { useTrip } from '../../../data/trip-context.ts'
import { useI18n } from '../../../i18n/i18n.ts'
import { formatDate } from '../../../model/format.ts'
import { placeholderCount } from '../../../model/points.ts'
import { todayIn } from '../../../model/today.ts'
import styles from './DayTabs.module.css'

/** Horizontally scrollable tabs, one per day; the active one is scrolled into view. */
export default function DayTabs({ active }: { active?: string }) {
  const { slug, trip } = useTrip()
  const { lang, t } = useI18n()
  const bar = useRef<HTMLElement>(null)
  const today = todayIn(trip.trip.timezone)

  useEffect(() => {
    const scroller = bar.current
    const tab = scroller?.querySelector<HTMLElement>('[aria-current="page"]')
    if (!scroller || !tab) return
    // horizontal only: scrollIntoView would also move the page
    scroller.scrollLeft = tab.offsetLeft - (scroller.clientWidth - tab.offsetWidth) / 2
  }, [active])

  // a mouse wheel scrolls vertically, and the bar has no visible scrollbar on touch: turn the wheel into a
  // horizontal scroll of the days, and give it back to the page at either end
  useEffect(() => {
    const scroller = bar.current
    if (!scroller) return
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return
      const delta = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * 16 : event.deltaY
      const max = scroller.scrollWidth - scroller.clientWidth
      const next = Math.min(max, Math.max(0, scroller.scrollLeft + delta))
      if (next === scroller.scrollLeft) return
      event.preventDefault()
      scroller.scrollLeft = next
    }
    scroller.addEventListener('wheel', onWheel, { passive: false })
    return () => scroller.removeEventListener('wheel', onWheel)
  }, [])

  return (
    <nav ref={bar} className={styles.bar} aria-label={t('itinerary.days')}>
      <ul className={styles.chips}>
        {trip.days.map((day, i) => {
          const holes = placeholderCount(day)
          return (
            <li key={day.date}>
              <NavLink to={`/${slug}/day/${day.date}`}
                className={({ isActive }) => (isActive ? `${styles.chip} ${styles.active}` : styles.chip)}>
                {/* the day still has holes to fill: a dashed mark on the corner, named for screen readers */}
                {holes > 0 && (
                  <span className={styles.holes} title={t('itinerary.placeholdersOf', { count: holes })}>
                    <span className={styles.visuallyHidden}>{t('itinerary.placeholdersOf', { count: holes })}</span>
                  </span>
                )}
                <span className={styles.date}>{formatDate(day.date, lang, 'short')}</span>
                <span className={styles.number}>
                  {t('itinerary.dayNumber', { n: i + 1 })}
                  {day.date === today && <>{' '}<span className={styles.today}>{t('itinerary.today')}</span></>}
                </span>
              </NavLink>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
