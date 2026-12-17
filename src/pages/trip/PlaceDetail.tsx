// `/:slug/places/:placeId`: everything about one place, with its audio guides and where it is in the itinerary.
import { useEffect, type ReactNode } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { isSameTrack, playerTrack, useAudio } from '../../audio/audio.ts'
import { PlayButton, SeekBar } from '../../components/audio/AudioControls.tsx'
import { BackIcon, GlobeIcon, PhoneIcon, PlacesIcon, TicketIcon } from '../../components/icons.tsx'
import PlaceBadges from '../../components/PlaceBadges.tsx'
import ResourceLink from '../../components/ResourceLink.tsx'
import { ItemPrice } from '../../components/Price.tsx'
import Stars from '../../components/Stars.tsx'
import { useTrip } from '../../data/trip-context.ts'
import { resolveResource } from '../../data/trips.ts'
import { useI18n, type Lang } from '../../i18n/i18n.ts'
import { formatClock, formatDate, locale } from '../../model/format.ts'
import { placeUrl } from '../../model/maps.ts'
import CategoryBadge from '../../components/CategoryBadge.tsx'
import { groupWeekly, placeUses, weekdays, type Weekday } from '../../model/places.ts'
import { placeResources } from '../../model/resources.ts'
import type { AudioTrack, OpeningHours, Place } from '../../model/trip.gen.ts'
import styles from './PlaceDetail.module.css'
import Markdown from '../../components/Markdown.tsx'

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** Weekday name in the UI language: 2024-01-01 was a Monday. */
function weekdayName(day: Weekday, lang: Lang): string {
  const date = new Date(Date.UTC(2024, 0, 1 + weekdays.indexOf(day)))
  return capitalize(new Intl.DateTimeFormat(locale(lang), { weekday: 'short', timeZone: 'UTC' }).format(date))
}

/** `Italiano` for `it`; the tag itself when the browser does not know it. */
function languageName(tag: string, lang: Lang): string {
  try {
    return capitalize(new Intl.DisplayNames(locale(lang), { type: 'language' }).of(tag) ?? tag)
  } catch {
    return tag
  }
}

function Section({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className={styles.section}>
      <h2 className={styles.sectionTitle}>{title}</h2>
      {children}
    </section>
  )
}

function WeeklyHours({ weekly }: { weekly: NonNullable<OpeningHours['weekly']> }) {
  const { lang, t } = useI18n()
  return (
    <table className={styles.weekly}>
      <tbody>
        {groupWeekly(weekly).map((group) => (
          <tr key={group.from}>
            <th scope="row">
              {weekdayName(group.from, lang)}
              {group.to !== group.from && ` – ${weekdayName(group.to, lang)}`}
            </th>
            <td>{group.ranges.length > 0 ? group.ranges.join(', ').replaceAll('-', '–') : t('places.closed')}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** A track of the place: plays in the shared player, which shows its progress here too while it is the current one. */
function AudioGuide({ track, place }: { track: AudioTrack; place: Place }) {
  const { slug, trip } = useTrip()
  const { lang, t } = useI18n()
  const { track: current } = useAudio()
  const playable = playerTrack(track, slug, place.name, trip.trip.title)
  const isCurrent = isSameTrack(current, playable)
  return (
    <li className={styles.track}>
      <div className={styles.trackHead}>
        {playable && <PlayButton track={playable} className={styles.play} />}
        <div>
          <p className={styles.trackTitle}>
            {track.title}
            {track.language && <span className={styles.trackLang}> · {languageName(track.language, lang)}</span>}
          </p>
          {playable && !isCurrent && track.durationSec !== undefined && (
            <p className={styles.trackDuration}>{formatClock(track.durationSec)}</p>
          )}
        </div>
      </div>
      {isCurrent && <SeekBar />}
      {!playable && <p className={styles.muted}>{t('places.audioUnavailable')}</p>}
      {track.transcript && (
        <details className={styles.transcript}>
          <summary>{t('places.transcript')}</summary>
          <Markdown className={styles.text} text={track.transcript} />
        </details>
      )}
    </li>
  )
}

function Actions({ place }: { place: Place }) {
  const { t } = useI18n()
  const maps = placeUrl(place)
  const links = [
    maps && { href: maps, label: t('places.openInMaps'), Icon: PlacesIcon, external: true },
    place.url && { href: place.url, label: t('places.website'), Icon: GlobeIcon, external: true },
    place.bookingUrl && { href: place.bookingUrl, label: t('places.booking'), Icon: TicketIcon, external: true },
    place.phone && { href: `tel:${place.phone.replace(/[^\d+]/g, '')}`, label: t('places.call'), Icon: PhoneIcon, external: false },
  ].filter((link) => !!link)
  if (links.length === 0) return null
  return (
    <div className={styles.actions}>
      {links.map(({ href, label, Icon, external }, index) => (
        <a
          key={href}
          href={href}
          className={index === 0 ? `${styles.action} ${styles.primary}` : styles.action}
          {...(external && { target: '_blank', rel: 'noreferrer' })}
        >
          <Icon />
          {label}
        </a>
      ))}
    </div>
  )
}

export default function PlaceDetail() {
  const { placeId } = useParams()
  const { slug, trip } = useTrip()
  const { lang, t } = useI18n()
  const place = trip.places.find((p) => p.id === placeId)
  const { hash } = useLocation()

  // `#audio` from the itinerary: go straight to the audio guides
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [hash, placeId])

  const back = (
    <Link to=".." relative="path" className={styles.back}>
      <BackIcon />
      {t('places.backToList')}
    </Link>
  )

  if (!place) {
    return (
      <>
        <h1>{t('places.notFound')}</h1>
        <p>{back}</p>
      </>
    )
  }

  const uses = placeUses(trip).get(place.id) ?? []
  const resources = placeResources(trip, place.id)
  const hours = place.openingHours
  const hasHours = hours && (hours.text || hours.closures || hours.weekly)

  return (
    <article>
      {back}
      {place.image && <img className={styles.hero} src={resolveResource(slug, place.image)} alt="" />}
      <h1 className={styles.name}>{place.name}</h1>
      <div className={styles.meta}>
        {place.category && <CategoryBadge category={place.category} />}
        {place.stars !== undefined && <Stars count={place.stars} />}
        <PlaceBadges place={place} />
      </div>
      {place.description && <p className={styles.description}><Markdown inline text={place.description} /></p>}

      <Actions place={place} />

      {place.tip && (
        <aside className={styles.tip}>
          <strong>{t('places.tip')}</strong>
          <Markdown className={styles.text} text={place.tip} />
        </aside>
      )}

      {place.info && (
        <Section title={t('places.info')}>
          <Markdown className={styles.text} text={place.info} />
        </Section>
      )}

      {hasHours && (
        <Section title={t('places.openingHours')}>
          {hours.text && <p className={styles.text}>{hours.text}</p>}
          {hours.weekly && <WeeklyHours weekly={hours.weekly} />}
          {hours.closures && <p className={`${styles.text} ${styles.muted}`}>{hours.closures}</p>}
        </Section>
      )}

      {place.visitDuration && (
        <Section title={t('places.visitDuration')}>
          <p>{place.visitDuration}</p>
        </Section>
      )}

      {(place.price !== undefined || place.priceInfo) && (
        <Section title={t('places.price')}>
          {place.price !== undefined && (
            <p>
              <ItemPrice item={place} />
            </p>
          )}
          {place.priceInfo && <p className={styles.muted}>{place.priceInfo}</p>}
        </Section>
      )}

      {place.directions && (
        <Section title={t('places.directions')}>
          <Markdown className={styles.text} text={place.directions} />
        </Section>
      )}

      {place.address && (
        <Section title={t('places.address')}>
          <p>{place.address}</p>
        </Section>
      )}

      {place.notes && (
        <Section title={t('places.notes')}>
          <Markdown className={styles.text} text={place.notes} />
        </Section>
      )}

      {place.audio && place.audio.length > 0 && (
        <Section id="audio" title={t('places.audio')}>
          <ul className={styles.tracks}>
            {place.audio.map((track, index) => (
              <AudioGuide key={track.id ?? index} track={track} place={place} />
            ))}
          </ul>
        </Section>
      )}

      {resources.length > 0 && (
        <Section id="resources" title={t('places.resources')}>
          <ul className={styles.resources}>
            {resources.map((resource) => (
              <li key={resource.id}>
                <ResourceLink resource={resource} className={styles.resource} />
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title={t('places.itinerary')}>
        {uses.length > 0 ? (
          <ul className={styles.uses}>
            {uses.map((use, index) => (
              <li key={use.stopId ?? index}>
                <Link to={{ pathname: `/${slug}`, hash: `day-${use.date}` }} className={styles.use}>
                  <span className={styles.useDay}>{t('places.dayNumber', { number: use.dayNumber })}</span>
                  <span>
                    {formatDate(use.date, lang, 'short')}
                    {use.time && ` · ${use.time}`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.muted}>{t('places.inWishlist')}</p>
        )}
      </Section>
    </article>
  )
}
