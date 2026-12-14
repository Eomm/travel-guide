import { Link } from 'react-router'
import { transportElementId, transportIcons } from '../../../components/travel-icons.ts'
import { ItemPrice } from '../../../components/Price.tsx'
import { useI18n } from '../../../i18n/i18n.ts'
import { countDays, formatDate, formatDateRange, formatDuration, formatLocalDateTime } from '../../../model/format.ts'
import type { Transport } from '../../../model/trip.gen.ts'
import { transportUses } from '../../../model/transports.ts'
import { useTrip } from '../../../data/trip-context.ts'
import Card, { Fact } from './Card.tsx'
import styles from './Card.module.css'
import { minutesBetween } from './dates.ts'

/** A local date-time with its timezone, when given, as a small label. */
function When({ value, timezone }: { value: string; timezone?: string }) {
  const { lang } = useI18n()
  return (
    <>
      {formatLocalDateTime(value, lang)}
      {timezone && <span className={styles.aside}> {timezone}</span>}
    </>
  )
}

/** The itinerary travels that use the transport: how many, and a link to each day. */
function Uses({ id }: { id: string }) {
  const { slug, trip } = useTrip()
  const { lang, t } = useI18n()
  const uses = transportUses(trip, id)
  if (!uses.length) return <p className={styles.footer}><span className={styles.muted}>{t('logistics.noTravels')}</span></p>
  const days = [...new Set(uses.map((use) => use.date))]
  return (
    <div className={styles.uses}>
      <p className={styles.usesTitle}>
        {t(uses.length === 1 ? 'logistics.travels.one' : 'logistics.travels.other', { count: uses.length })}
      </p>
      <ul className={styles.usesList}>
        {days.map((date) => {
          const count = uses.filter((use) => use.date === date).length
          return (
            <li key={date}>
              <Link to={`/${slug}/day/${date}`}>
                {formatDate(date, lang)}
                {count > 1 && <span className={styles.aside}> ×{count}</span>}
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export default function TransportCard({ transport: tr }: { transport: Transport }) {
  const { lang, t } = useI18n()
  const Icon = transportIcons[tr.type]
  const route = [tr.from, tr.to].filter(Boolean).join(' → ')
  // a duration across timezones would need the offsets: only when both are the same (or both missing)
  const minutes =
    tr.departure && tr.arrival && tr.departureTimezone === tr.arrivalTimezone
      ? minutesBetween(tr.departure, tr.arrival)
      : undefined
  const validDays = tr.validFrom && tr.validTo ? countDays(tr.validFrom, tr.validTo) : undefined
  return (
    <Card
      id={transportElementId(tr.id)}
      icon={<Icon />}
      title={tr.title}
      footer={<Uses id={tr.id} />}
      meta={[t(`logistics.type.${tr.type}`), route].filter(Boolean).join(' · ')}
      notes={tr.notes}
      links={tr.url ? [{ href: tr.url, label: t('logistics.website') }] : []}
    >
      {tr.departure && (
        <Fact label={t('logistics.departure')}>
          <When value={tr.departure} timezone={tr.departureTimezone} />
        </Fact>
      )}
      {tr.arrival && (
        <Fact label={t('logistics.arrival')}>
          <When value={tr.arrival} timezone={tr.arrivalTimezone} />
        </Fact>
      )}
      {minutes !== undefined && <Fact label={t('logistics.duration')}>{formatDuration(minutes, lang)}</Fact>}
      {(tr.validFrom || tr.validTo) && (
        <Fact label={t('logistics.validity')}>
          {tr.validFrom && tr.validTo
            ? formatDateRange(tr.validFrom, tr.validTo, lang)
            : formatDate((tr.validFrom ?? tr.validTo)!, lang)}
          {validDays !== undefined && (
            <span className={styles.aside}>
              {' '}
              ({t(validDays === 1 ? 'logistics.days.one' : 'logistics.days.other', { count: validDays })})
            </span>
          )}
        </Fact>
      )}
      {tr.price !== undefined && (
        <Fact label={t('logistics.price')}>
          <ItemPrice item={tr} />
        </Fact>
      )}
    </Card>
  )
}
