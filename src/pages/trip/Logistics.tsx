import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import Price from '../../components/Price.tsx'
import { perPersonLabel } from '../../components/price-label.ts'
import { useTrip } from '../../data/trip-context.ts'
import { useI18n, type MessageKey } from '../../i18n/i18n.ts'
import { tripCost } from '../../model/budget.ts'
import AccommodationCard from './logistics/AccommodationCard.tsx'
import { byTime } from './logistics/dates.ts'
import ReservationCard from './logistics/ReservationCard.tsx'
import TodoList from './logistics/TodoList.tsx'
import TransportCard from './logistics/TransportCard.tsx'
import styles from './Logistics.module.css'

type Section = 'accommodations' | 'transports' | 'reservations'

/** Scrolls to the element of the URL hash (e.g. a transport linked from the itinerary) once the page is shown. */
function useScrollToHash() {
  const { hash } = useLocation()
  useEffect(() => {
    if (hash) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ block: 'start' })
  }, [hash])
}

export default function Logistics() {
  const { trip } = useTrip()
  const { t } = useI18n()
  // the section the chips of the summary filter on; undefined shows them all
  const [only, setOnly] = useState<Section>()
  useScrollToHash()
  const logistics = trip.logistics ?? {}
  const accommodations = byTime(logistics.accommodations ?? [], (a) => a.checkIn)
  const transports = byTime(logistics.transports ?? [], (tr) => tr.departure ?? tr.validFrom ?? tr.arrival)
  const reservations = byTime(logistics.reservations ?? [], (r) => `${r.date}T${r.time ?? ''}`)
  const counts: Record<Section, number> = {
    accommodations: accommodations.length,
    transports: transports.length,
    reservations: reservations.length,
  }
  const sections = (Object.keys(counts) as Section[]).filter((section) => counts[section] > 0)
  const shown = (section: Section) => counts[section] > 0 && (only === undefined || only === section)
  const todos = logistics.todos ?? []
  const todoList = todos.length > 0 && <TodoList todos={todos} headingClassName={styles.heading} />

  if (!sections.length) {
    return (
      <>
        <h1>{t('logistics.title')}</h1>
        {todoList || <p className={styles.empty}>{t('logistics.empty')}</p>}
      </>
    )
  }

  const cost = tripCost(trip)
  const subtotal = cost.accommodations + cost.transports + cost.reservations
  const booked = new Set(trip.days.flatMap((day) => day.stops.map((stop) => stop.bookedId)))
  const someBooked = reservations.some((r) => booked.has(r.id))
  const countLabel = (section: Section) =>
    t(`logistics.${section}.${counts[section] === 1 ? 'one' : 'other'}` as MessageKey, { count: counts[section] })

  return (
    <>
      <h1>{t('logistics.title')}</h1>
      {todoList}
      <section className={styles.summary} aria-label={t('logistics.summary')}>
        <ul className={styles.counts} aria-label={t('logistics.filter')}>
          {sections.map((section) => (
            <li key={section}>
              <button type="button" className={styles.count} aria-pressed={only === section}
                onClick={() => setOnly(only === section ? undefined : section)}>
                {countLabel(section)}
              </button>
            </li>
          ))}
        </ul>
        <p className={styles.subtotal}>
          <span>{perPersonLabel('logistics.subtotal', trip, t)}</span>
          <strong>
            <Price amount={subtotal} />
          </strong>
        </p>
        {someBooked && <p className={styles.hint}>{t('logistics.subtotalHint')}</p>}
      </section>

      {shown('accommodations') && (
        <section id="accommodations" className={styles.section}>
          <h2 className={styles.heading}>{t('logistics.accommodations')}</h2>
          <div className={styles.list}>
            {accommodations.map((a) => (
              <AccommodationCard key={a.id} accommodation={a} />
            ))}
          </div>
        </section>
      )}

      {shown('transports') && (
        <section id="transports" className={styles.section}>
          <h2 className={styles.heading}>{t('logistics.transports')}</h2>
          <div className={styles.list}>
            {transports.map((tr) => (
              <TransportCard key={tr.id} transport={tr} />
            ))}
          </div>
        </section>
      )}

      {shown('reservations') && (
        <section id="reservations" className={styles.section}>
          <h2 className={styles.heading}>{t('logistics.reservations')}</h2>
          <div className={styles.list}>
            {reservations.map((r) => (
              <ReservationCard key={r.id} reservation={r} />
            ))}
          </div>
        </section>
      )}
    </>
  )
}
