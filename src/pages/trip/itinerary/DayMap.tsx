import { AdvancedMarker, Polyline, useMap, useMapsLibrary } from '@vis.gl/react-google-maps'
import { useEffect, useState } from 'react'
import { FlagIcon, PlacesIcon, RouteIcon } from '../../../components/icons.tsx'
import { coords, type LatLng, mapsKey } from '../../../components/map/map.ts'
import { MapCard, MapView } from '../../../components/map/MapCard.tsx'
import { useI18n } from '../../../i18n/i18n.ts'
import type { EndLeg, Leg, Point, Segment } from '../../../model/points.ts'
import styles from './DayMap.module.css'
import { cachedRoute, loadRoute, routeRequest, strokeColors } from './map.ts'
import { useRouteDistances } from './route-distances.ts'

interface Props {
  start?: Point
  legs: Leg[]
  /** The number of each stop (`stopNumbers`); undefined for a point of passage, drawn as a small dot. */
  numbers: (number | undefined)[]
  /** The leg to the end of the day, if any. */
  endLeg?: EndLeg
  /** A stop marker was tapped: index of the stop in the day. */
  onSelectStop: (index: number) => void
  /** The stop to center the map on (its number was tapped): a new object for each tap. */
  focus?: StopFocus
  /** The whole day in Google Maps (`dayRouteUrl`), if it can be built. */
  route?: string
}

export interface StopFocus {
  /** Index of the stop in the day. */
  index: number
}

const dashed: Pick<google.maps.PolylineOptions, 'strokeOpacity' | 'icons'> = {
  strokeOpacity: 0,
  icons: [{
    icon: { path: 'M 0,-1 0,1', strokeOpacity: 1, strokeColor: strokeColors.straight, strokeWeight: 4, scale: 3 },
    offset: '0',
    repeat: '14px',
  }],
}

/** One leg: the real route for walk / drive / bike, else (or while loading, or on error) a dashed straight line. */
function LegLine({ leg }: { leg: Segment }) {
  const library = useMapsLibrary('routes')
  const { report } = useRouteDistances()
  const request = routeRequest(leg)
  const [route, setRoute] = useState(() => request && cachedRoute(request.key)?.path)

  useEffect(() => {
    if (!library || !request) return
    let active = true
    loadRoute(library, request).then((found) => {
      if (!active || !found) return
      setRoute(found.path)
      report(request.key, found.km)
    })
    return () => {
      active = false
    }
    // the request is identified by its key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [library, request?.key, report])

  if (route) return <Polyline path={route} strokeColor={strokeColors.route} strokeOpacity={0.9} strokeWeight={5} />
  const from = coords(leg.from)
  const to = coords(leg.to)
  return from && to ? <Polyline path={[from, to]} {...dashed} /> : null
}

/** Centers the map on the focused stop, once per tap. */
function CenterOn({ position, focus }: { position?: LatLng; focus?: StopFocus }) {
  const map = useMap()
  useEffect(() => {
    if (!map || !position) return
    map.panTo(position)
    map.setZoom(Math.max(map.getZoom() ?? 0, 16))
    // the position belongs to the focus: a tap centers the map, not a new render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, focus])
  return null
}

const samePosition = (a?: LatLng, b?: LatLng) => a !== undefined && b !== undefined && a.lat === b.lat && a.lng === b.lng

function MapContent({ start, legs, numbers, endLeg, onSelectStop, focus }: Props) {
  const startPosition = coords(start)
  const endPosition = coords(endLeg?.to)
  const positions = [startPosition, ...legs.map((leg) => coords(leg.to)), endPosition].filter((p) => p !== undefined)
  // a day that ends where it starts (e.g. the hotel) gets one marker
  const endMarker = endLeg && endPosition && !samePosition(startPosition, endPosition)

  return (
    <MapView positions={positions}>
      <CenterOn position={focus && coords(legs[focus.index]?.to)} focus={focus} />
      {legs.map((leg, i) => (
        <LegLine key={`${leg.stop.id ?? i}:${routeRequest(leg)?.key}`} leg={leg} />
      ))}
      {endLeg && <LegLine key={`end:${routeRequest(endLeg)?.key}`} leg={endLeg} />}
      {start && startPosition && (
        <AdvancedMarker position={startPosition} title={start.name}>
          <span className={`${styles.marker} ${styles.startMarker}`}>
            <PlacesIcon />
          </span>
        </AdvancedMarker>
      )}
      {legs.map((leg, i) => {
        const position = coords(leg.to)
        const number = numbers[i]
        if (position && number === undefined) {
          return (
            <AdvancedMarker key={leg.stop.id ?? i} position={position} title={leg.to.name}>
              <span className={styles.viaMarker} />
            </AdvancedMarker>
          )
        }
        return position && (
          <AdvancedMarker key={leg.stop.id ?? i} position={position} title={`${number}. ${leg.to.name}`}
            onClick={() => onSelectStop(i)}>
            <span className={focus?.index === i ? `${styles.marker} ${styles.focused}` : styles.marker}>{number}</span>
          </AdvancedMarker>
        )
      })}
      {endMarker && (
        <AdvancedMarker position={endPosition} title={endLeg.to.name}>
          <span className={`${styles.marker} ${styles.endMarker}`}>
            <FlagIcon />
          </span>
        </AdvancedMarker>
      )}
    </MapView>
  )
}

/** Element id of the day map card, scrolled to when a stop number is tapped. */
export const mapElementId = 'day-map'

/**
 * Map of the day: start, numbered stops and end, legs as routes or dashed lines, with the link to open the day in
 * Google Maps in its header. Without an API key or points to draw, only that link.
 */
export default function DayMap(props: Props) {
  const { t } = useI18n()
  const { route } = props
  const hasPoints = [props.start, ...props.legs.map((leg) => leg.to), props.endLeg?.to].some((p) => coords(p))
  if (!mapsKey || !hasPoints) {
    return route ? (
      <a className={styles.route} href={route} target="_blank" rel="noreferrer">
        <RouteIcon />
        {t('itinerary.openDayInMaps')}
      </a>
    ) : null
  }
  const routeLink = route && (
    <a className={styles.headerRoute} href={route} target="_blank" rel="noreferrer"
      aria-label={t('itinerary.openDayInMaps')} title={t('itinerary.openDayInMaps')}>
      <RouteIcon />
      {t('itinerary.googleMaps')}
    </a>
  )
  return (
    <MapCard id={mapElementId} titleId="day-map-title" title={t('itinerary.map')} showLabel={t('itinerary.showMap')}
      hideLabel={t('itinerary.hideMap')} unavailable={t('itinerary.mapUnavailable')} storageKey="travel-guide.dayMap.hidden"
      actions={routeLink}>
      <MapContent {...props} />
    </MapCard>
  )
}
