import { Link } from 'react-router'
import LanguageSwitch from '../components/LanguageSwitch.tsx'
import ThemeToggle from '../components/ThemeToggle.tsx'
import { countDone, loadTicks } from '../data/todos.ts'
import { loadTripIndex, resolveResource } from '../data/trips.ts'
import { useAsync } from '../data/useAsync.ts'
import { useI18n } from '../i18n/i18n.ts'
import { countDays, formatDateRange } from '../model/format.ts'
import { todayIn } from '../model/today.ts'
import type { TripSummary } from '../model/trip-index.ts'
import styles from './Home.module.css'

/** How many things to do before the trip are done on this device, until the trip starts. */
function TodoProgress({ trip }: { trip: TripSummary }) {
  const { t } = useI18n()
  const today = todayIn(Intl.DateTimeFormat().resolvedOptions().timeZone)
  if (!trip.todos || today >= trip.startDate) return null
  const done = countDone(trip.todos, loadTicks(trip.slug))
  const total = trip.todos.length
  return (
    <p className={done === total ? `${styles.todos} ${styles.todosDone}` : styles.todos}>
      {done === total ? t('home.todosDone') : t('home.todos', { done, total })}
    </p>
  )
}

function TripCard({ trip }: { trip: TripSummary }) {
  const { lang, t } = useI18n()
  const days = countDays(trip.startDate, trip.endDate)
  return (
    <Link to={`/${trip.slug}`} className={styles.card}>
      {trip.cover && <img className={styles.cover} src={resolveResource(trip.slug, trip.cover)} alt="" loading="lazy" />}
      <div className={styles.body}>
        <h2 className={styles.title}>{trip.title}</h2>
        {trip.subtitle && <p className={styles.subtitle}>{trip.subtitle}</p>}
        <p className={styles.meta}>
          <span>{formatDateRange(trip.startDate, trip.endDate, lang)}</span>
          <span className={styles.days}>{t(days === 1 ? 'home.days.one' : 'home.days.other', { count: days })}</span>
        </p>
        <TodoProgress trip={trip} />
      </div>
    </Link>
  )
}

export default function Home() {
  const { t } = useI18n()
  const index = useAsync(loadTripIndex)
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1>{t('home.title')}</h1>
        <div className={styles.actions}>
          <ThemeToggle />
          <LanguageSwitch />
        </div>
      </header>
      {index.status === 'loading' && <p className={styles.status}>{t('common.loading')}</p>}
      {index.status === 'error' && (
        <p role="alert">{t('home.loadError', { message: index.error.message })}</p>
      )}
      {index.status === 'success' && index.data.length === 0 && <p className={styles.status}>{t('home.empty')}</p>}
      {index.status === 'success' && index.data.length > 0 && (
        <ul className={styles.list}>
          {index.data.map((trip) => (
            <li key={trip.slug}>
              <TripCard trip={trip} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
