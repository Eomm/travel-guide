import type { ComponentType } from 'react'
import { NavLink, useMatch, useParams } from 'react-router'
import { lastDay } from '../data/last-day.ts'
import { useI18n, type MessageKey } from '../i18n/i18n.ts'
import { BudgetIcon, ItineraryIcon, LogisticsIcon, PlacesIcon, ResourcesIcon } from './icons.tsx'
import styles from './TabBar.module.css'

export interface Tab {
  /** Path relative to the current route. */
  to: string
  label: MessageKey
  Icon: ComponentType
  /** Active only on that exact path, not on the paths below it. */
  end?: boolean
  /** Active whatever the path (the itinerary tab on any day). */
  active?: boolean
}

// Paths relative to the trip route (`/:slug`); see the child routes in App.tsx.
// Only the itinerary (index) matches exactly, so Places stays active on `places/:placeId`.
const tripTabs: Tab[] = [
  { to: '.', label: 'nav.itinerary', Icon: ItineraryIcon },
  { to: 'places', label: 'nav.places', Icon: PlacesIcon },
  { to: 'logistics', label: 'nav.logistics', Icon: LogisticsIcon },
  { to: 'budget', label: 'nav.budget', Icon: BudgetIcon },
  { to: 'resources', label: 'nav.resources', Icon: ResourcesIcon },
]

/** Fixed bottom navigation between the sections of a page: the trip ones by default. */
export default function TabBar({ tabs, label = 'nav.tabs' }: { tabs?: Tab[]; label?: MessageKey }) {
  const { t } = useI18n()
  // the itinerary tab (`.`) also covers the day pages
  const dayMatch = useMatch('/:slug/day/:date')
  // back to the day shown, or last shown, not to today's: read on every render, i.e. on every navigation
  const { slug } = useParams()
  const day = dayMatch?.params.date ?? (slug === undefined ? undefined : lastDay(slug))
  const shown: Tab[] = tabs ?? tripTabs.map((tab) =>
    tab.to === '.' ? { ...tab, to: day ? `day/${day}` : '.', end: true, active: dayMatch !== null } : tab)
  return (
    <nav className={styles.tabBar} aria-label={t(label)}>
      <ul className={styles.tabs}>
        {shown.map(({ to, label, Icon, end, active }) => (
          <li key={label}>
            <NavLink to={to} end={end} className={({ isActive }) => (isActive || active ? `${styles.tab} ${styles.active}` : styles.tab)}>
              <Icon />
              <span>{t(label)}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
