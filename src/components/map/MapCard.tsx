import { APILoadingStatus, APIProvider, ColorScheme, Map, useApiLoadingStatus, useMap } from '@vis.gl/react-google-maps'
import { type ReactNode, useEffect, useRef } from 'react'
import { MapIcon, MapOffIcon } from '../icons.tsx'
import { useTheme } from '../../theme/theme.ts'
import styles from './MapCard.module.css'
import { type LatLng, mapId, mapsKey, useHiddenMap, useOnline } from './map.ts'

interface CardProps {
  /** Id of the card, e.g. to scroll to it. */
  id?: string
  /** Id of the title, for aria-labelledby. */
  titleId: string
  title: string
  showLabel: string
  hideLabel: string
  /** Shown offline or when the API fails to load. */
  unavailable: string
  /** localStorage key of the "Hide map" choice. */
  storageKey: string
  /**
   * More controls in the header, before the show/hide button (e.g. a link to Google Maps). They take the place of
   * the title, which stays for screen readers only: on a phone there is no room for all three.
   */
  actions?: ReactNode
  /** The map and what goes with it: rendered only when shown, online and loaded. */
  children: ReactNode
}

function Loaded({ unavailable, children }: { unavailable: string; children: ReactNode }) {
  const status = useApiLoadingStatus()
  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return <p className={styles.note}>{unavailable}</p>
  }
  return children
}

/** Collapsible card with an embedded map. Renders nothing without an API key. */
export function MapCard({ id, titleId, title, showLabel, hideLabel, unavailable, storageKey, actions, children }: CardProps) {
  const online = useOnline()
  const [hidden, toggle] = useHiddenMap(storageKey)
  if (!mapsKey) return null
  return (
    <section id={id} className={styles.card} aria-labelledby={titleId}>
      <div className={styles.header}>
        <h2 id={titleId} className={actions ? styles.visuallyHidden : styles.title}>{title}</h2>
        {actions}
        <button type="button" className={styles.toggle} aria-expanded={!hidden} onClick={toggle}>
          {hidden ? <MapIcon /> : <MapOffIcon />}
          {hidden ? showLabel : hideLabel}
        </button>
      </div>
      {!hidden && (online ? (
        <APIProvider apiKey={mapsKey}>
          <Loaded unavailable={unavailable}>{children}</Loaded>
        </APIProvider>
      ) : (
        <p className={styles.note}>{unavailable}</p>
      ))}
    </section>
  )
}

/** Fits the map to the points when they change (e.g. another day), not on every render. */
function FitBounds({ positions }: { positions: LatLng[] }) {
  const map = useMap()
  const fitted = useRef('')
  useEffect(() => {
    const signature = positions.map((p) => `${p.lat},${p.lng}`).join('|')
    if (!map || positions.length === 0 || fitted.current === signature) return
    fitted.current = signature
    if (positions.length === 1) {
      map.setCenter(positions[0])
      map.setZoom(15)
      return
    }
    const bounds = new google.maps.LatLngBounds()
    for (const position of positions) bounds.extend(position)
    map.fitBounds(bounds, 40)
  })
  return null
}

/** The map inside a MapCard, fitted to `positions`; markers and lines as children. */
export function MapView({ positions, children }: { positions: LatLng[]; children: ReactNode }) {
  const { theme } = useTheme()
  // the color scheme is fixed when the map is created: a new theme needs a new map (`key`)
  return (
    <Map key={theme} className={styles.map} mapId={mapId} defaultCenter={positions[0]} defaultZoom={13}
      gestureHandling="cooperative" disableDefaultUI zoomControl clickableIcons={false}
      colorScheme={theme === 'dark' ? ColorScheme.DARK : ColorScheme.LIGHT}>
      <FitBounds positions={positions} />
      {children}
    </Map>
  )
}
