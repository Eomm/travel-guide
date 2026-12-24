import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FlagIcon, PlacesIcon } from '../../../components/icons.tsx'
import Price from '../../../components/Price.tsx'
import { perPersonLabel } from '../../../components/price-label.ts'
import { useTrip } from '../../../data/trip-context.ts'
import { useI18n } from '../../../i18n/i18n.ts'
import { dayCost } from '../../../model/budget.ts'
import { formatDate } from '../../../model/format.ts'
import { walkingKm } from '../../../model/geo.ts'
import { dayRouteUrl, placeUrl } from '../../../model/maps.ts'
import {
  dayEndLeg, type DayEndPoint, dayLegs, type Point, placeholderCount, stopNumbers, dayStartPoint, type DayStartPoint, estimatedDeparture, type Segment,
} from '../../../model/points.ts'
import { nowIndex, timeIn, todayIn } from '../../../model/today.ts'
import type { Day, Stop } from '../../../model/trip.gen.ts'
import { coords, mapsKey } from '../../../components/map/map.ts'
import DayMap, { mapElementId, type StopFocus } from './DayMap.tsx'
import styles from './DaySection.module.css'
import { kmText } from './labels.ts'
import { legDistance, RouteDistancesContext, useRouteDistances } from './route-distances.ts'
import PlaceholderCard from './PlaceholderCard.tsx'
import StopCard from './StopCard.tsx'
import TravelLeg from './TravelLeg.tsx'
import Markdown from '../../../components/Markdown.tsx'

/** `estimate`: the departure computed from the first stop, shown when the start has no time. */
function StartRow({ start, estimate, notes }: { start: DayStartPoint; estimate?: string; notes?: string }) {
  const { t } = useI18n()
  const { point, time, fromStay } = start
  const maps = placeUrl(point)
  return (
    <div className={styles.start}>
      <span className={styles.startIcon}>
        <PlacesIcon />
      </span>
      <div className={styles.startText}>
        <span className={styles.label}>
          {t('itinerary.start')}
          {time && ` · ${time}`}
          {!time && estimate && (
            <span title={t('itinerary.estimatedDeparture')}>
              {` · ≈ ${estimate}`}
              <span className={styles.visuallyHidden}> ({t('itinerary.estimatedDeparture')})</span>
            </span>
          )}
        </span>
        <span>{fromStay ? t('itinerary.fromStay', { name: point.name }) : point.name}</span>
        {notes && <Markdown className={styles.pointNotes} text={notes} />}
      </div>
      {maps && (
        <a className={styles.link} href={maps} target="_blank" rel="noreferrer"
          aria-label={t('itinerary.mapsOf', { name: point.name })} title={t('itinerary.maps')}>
          <PlacesIcon />
        </a>
      )}
    </div>
  )
}

/** A point of passage (`stop.via`): a station where the trip changes mode, between two travels. */
function ViaRow({ point, stop }: { point: Point; stop: Stop }) {
  const { t } = useI18n()
  const maps = placeUrl(point)
  return (
    <div className={styles.start}>
      <span className={`${styles.startIcon} ${styles.viaIcon}`} />
      <div className={styles.startText}>
        <span className={styles.label}>
          {t('itinerary.via')}
          {stop.time && ` · ${stop.time}`}
        </span>
        <span>{point.name}</span>
        {stop.notes && <Markdown className={styles.pointNotes} text={stop.notes} />}
      </div>
      {maps && (
        <a className={styles.link} href={maps} target="_blank" rel="noreferrer"
          aria-label={t('itinerary.mapsOf', { name: point.name })} title={t('itinerary.maps')}>
          <PlacesIcon />
        </a>
      )}
    </div>
  )
}

function EndRow({ end, notes }: { end: DayEndPoint; notes?: string }) {
  const { t } = useI18n()
  const { point, time, source } = end
  const maps = placeUrl(point)
  return (
    <div className={styles.start}>
      <span className={`${styles.startIcon} ${styles.endIcon}`}>
        <FlagIcon />
      </span>
      <div className={styles.startText}>
        <span className={styles.label}>
          {t('itinerary.end')}
          {time && ` · ${time}`}
        </span>
        <span>{point.name}</span>
        {source !== 'explicit' && (
          <span className={styles.hint}>{t(source === 'stay' ? 'itinerary.endStay' : 'itinerary.endNextStart')}</span>
        )}
        {notes && <Markdown className={styles.pointNotes} text={notes} />}
      </div>
      {maps && (
        <a className={styles.link} href={maps} target="_blank" rel="noreferrer"
          aria-label={t('itinerary.mapsOf', { name: point.name })} title={t('itinerary.maps')}>
          <PlacesIcon />
        </a>
      )}
    </div>
  )
}

/** `legs`: the legs to the stops and to the end of the day (walking km). */
function DayRecap({ day, legs }: { day: Day; legs: Segment[] }) {
  const { trip } = useTrip()
  const { lang, t } = useI18n()
  const { km } = useRouteDistances()
  const walking = walkingKm(legs.map((leg) => ({ travel: leg.travel, distance: legDistance(leg, km) })))
  const holes = placeholderCount(day)
  return (
    <div className={styles.recap}>
      <h2 className={styles.recapTitle}>{t('itinerary.recap')}</h2>
      <dl className={styles.stats}>
        <div>
          <dt>{t('itinerary.stopCount')}</dt>
          <dd>{day.stops.filter((stop) => !stop.via && !stop.placeholder).length}</dd>
        </div>
        {holes > 0 && (
          <div className={styles.holes}>
            <dt>{t('itinerary.placeholders')}</dt>
            <dd>{holes}</dd>
          </div>
        )}
        <div>
          <dt>{perPersonLabel('itinerary.dayTotal', trip, t)}</dt>
          <dd>
            <Price amount={dayCost(day, trip).total} />
          </dd>
        </div>
        {walking.km > 0 && (
          <div>
            <dt>{t('itinerary.walking')}</dt>
            <dd>{kmText(walking, lang, t)}</dd>
          </div>
        )}
      </dl>
    </div>
  )
}

/** Stable element id of a stop card, the target of the map markers. */
const stopElementId = (stop: Stop, index: number) => `stop-${stop.id ?? index + 1}`

/** Real route lengths reported by the map, by route key. */
function useRouteKm() {
  const [km, setKm] = useState<Record<string, number>>({})
  const report = useCallback((key: string, value: number) => {
    setKm((known) => (known[key] === value ? known : { ...known, [key]: value }))
  }, [])
  return useMemo(() => ({ km, report }), [km, report])
}

/** Scrolls to a stop card and highlights it for a moment. */
function useStopHighlight() {
  const [highlighted, setHighlighted] = useState<string>()
  const timer = useRef<number>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const select = useCallback((id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setHighlighted(id)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setHighlighted(undefined), 1500)
  }, [])
  return { highlighted, select }
}

/** The time in the trip timezone, updated every minute; undefined when `enabled` is false (not today). */
function useNow(timeZone: string, enabled: boolean): string | undefined {
  const [now, setNow] = useState(() => timeIn(timeZone))
  useEffect(() => {
    if (!enabled) return
    const update = () => setNow(timeIn(timeZone))
    update()
    const interval = window.setInterval(update, 30_000)
    return () => window.clearInterval(interval)
  }, [timeZone, enabled])
  return enabled ? now : undefined
}

/** The current time on the line of today, between the stops already started and the next one. */
function NowRow({ time }: { time: string }) {
  const { t } = useI18n()
  return (
    <li className={styles.now}>
      <span className={styles.nowDot} />
      <span className={styles.nowLabel}>{t('itinerary.now', { time })}</span>
    </li>
  )
}

/** One day: heading, notes, map (with the link to the day in Google Maps), start point, stops with the travel legs between them, end point, recap. */
export default function DaySection({ day }: { day: Day }) {
  const { trip } = useTrip()
  const { lang, t } = useI18n()
  const start = dayStartPoint(day, trip)
  const legs = dayLegs(day, trip)
  const endLeg = dayEndLeg(day, trip)
  const numbers = stopNumbers(day)
  const date = formatDate(day.date, lang, 'long')
  const routeKm = useRouteKm()
  const isToday = day.date === todayIn(trip.trip.timezone)
  const now = useNow(trip.trip.timezone, isToday)
  // where the "now" marker goes on the line: before the first stop still to come
  const nowAt = now === undefined ? undefined : nowIndex(legs.map((leg) => (leg.stop.via ? undefined : leg.stop.time)), now)
  const nowRow = (index: number) => (now !== undefined && nowAt === index ? <NowRow key="now" time={now} /> : null)
  const { highlighted, select } = useStopHighlight()
  // the stop to center the map on, for this day only
  const [focus, setFocus] = useState<StopFocus & { date: string }>()
  const dayFocus = focus?.date === day.date ? focus : undefined
  const showOnMap = (index: number) => {
    setFocus({ date: day.date, index })
    document.getElementById(mapElementId)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
  // the first point is the origin: the travel to reach it is not part of the route
  const segments: Segment[] = endLeg ? [...legs, endLeg] : legs
  // a placeholder is nowhere yet: not a point of the route
  const routeSegments: Segment[] = [...legs.filter((leg) => !leg.stop.placeholder), ...(endLeg ? [endLeg] : [])]
  const route = dayRouteUrl(
    [...(start ? [start.point] : []), ...routeSegments.map((leg) => leg.to)],
    routeSegments.filter((leg) => leg.from).map((leg) => leg.travel?.mode),
  )
  return (
    <RouteDistancesContext value={routeKm}>
      <section>
        <h1 className={styles.heading}>
          <span className={styles.date}>
            {date}
            {isToday && <>{' '}<span className={styles.today}>{t('itinerary.today')}</span></>}
          </span>
          {day.title && <span className={styles.title}>{day.title}</span>}
        </h1>
        {day.notes && <Markdown className={styles.notes} text={day.notes} />}
        <DayMap start={start?.point} legs={legs} numbers={numbers} endLeg={endLeg} onSelectStop={(i) => select(stopElementId(legs[i].stop, i))}
          focus={dayFocus} route={route} />
        <ol className={styles.timeline} aria-label={t('itinerary.stopsOf', { date })}>
          {start && (
            <li>
              <StartRow start={start} estimate={estimatedDeparture(day)} notes={day.start?.notes} />
            </li>
          )}
          {legs.map((leg, i) => [
            nowRow(i),
            <li key={leg.stop.id ?? i}>
              {/* a placeholder is nowhere yet: no travel to reach it */}
              {leg.stop.placeholder ? (
                <PlaceholderCard stop={leg.stop} id={stopElementId(leg.stop, i)} />
              ) : (
                <>
                  <TravelLeg leg={leg} />
                  {leg.stop.via ? (
                    <ViaRow point={leg.to} stop={leg.stop} />
                  ) : (
                    <StopCard stop={leg.stop} point={leg.to} date={day.date} id={stopElementId(leg.stop, i)}
                      number={numbers[i]} highlighted={highlighted === stopElementId(leg.stop, i)}
                      onShowOnMap={mapsKey && coords(leg.to) ? () => showOnMap(i) : undefined} />
                  )}
                </>
              )}
            </li>,
          ])}
          {nowRow(legs.length)}
          {endLeg && (
            <li>
              <TravelLeg leg={endLeg} />
              <EndRow end={endLeg.end} notes={day.end?.notes} />
            </li>
          )}
        </ol>
        <DayRecap day={day} legs={segments} />
      </section>
    </RouteDistancesContext>
  )
}
