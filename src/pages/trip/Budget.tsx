import { useMemo } from 'react'
import { Link, type To } from 'react-router'
import Price from '../../components/Price.tsx'
import { perPersonLabel } from '../../components/price-label.ts'
import { transportElementId } from '../../components/travel-icons.ts'
import { useTrip } from '../../data/trip-context.ts'
import { useI18n, type Lang } from '../../i18n/i18n.ts'
import { type CostCategory, type CostItem, costItems, missingPrices, travelers } from '../../model/budget.ts'
import { countDays, formatDate, formatPrice, locale } from '../../model/format.ts'
import type { Trip } from '../../model/trip.gen.ts'
import Bar from './budget/Bar.tsx'
import { useExcluded } from './budget/excluded.ts'
import styles from './Budget.module.css'

const formatPercent = (ratio: number, lang: Lang) =>
  new Intl.NumberFormat(locale(lang), { style: 'percent', maximumFractionDigits: 0 }).format(ratio)

interface Costs {
  /** Every record with a cost. */
  items: CostItem[]
  /** The ones counted in the totals: not excluded. */
  included: CostItem[]
  excluded: ReturnType<typeof useExcluded>
}

const sumOf = (items: CostItem[]) => items.reduce((sum, item) => sum + item.amount, 0)

function Total({ included, items, excluded }: Costs) {
  const { trip } = useTrip()
  const { lang, t } = useI18n()
  const total = sumOf(included)
  const price = formatPrice(total, trip.trip, lang)
  const perDay = total / countDays(trip.trip.startDate, trip.trip.endDate)
  const count = travelers(trip)
  const group = formatPrice(total * count, trip.trip, lang)
  const left = items.length - included.length
  return (
    <section className={styles.total}>
      <h2 className={styles.totalLabel}>{perPersonLabel('budget.total', trip, t)}</h2>
      <p className={styles.totalAmount}>{price.main}</p>
      {price.converted && <p className={styles.totalConverted}>{price.converted}</p>}
      {total > 0 && <p className={styles.perDay}>{t('budget.perDay', { amount: formatPrice(perDay, trip.trip, lang).main })}</p>}
      {total > 0 && count > 1 && (
        <p className={styles.perDay}>
          {t('budget.groupTotal', { amount: [group.main, group.converted].filter(Boolean).join(' '), count })}
        </p>
      )}
      {left > 0 && (
        <p className={styles.excludedNote}>
          {t(left === 1 ? 'budget.excluded.one' : 'budget.excluded.other', { count: left })}
          <button type="button" className={styles.includeAll} onClick={excluded.includeAll}>{t('budget.includeAll')}</button>
        </p>
      )}
    </section>
  )
}

const categories: CostCategory[] = ['activities', 'tasks', 'travel', 'accommodations', 'transports', 'reservations']

/** Where an item is described: its day in the itinerary, or the logistics (a transport has its own anchor). */
function itemLink(item: CostItem, slug: string): To {
  if (!item.logistics) return `/${slug}/day/${item.date}`
  const hash = item.logistics.kind === 'transport' ? transportElementId(item.logistics.id) : ''
  return { pathname: `/${slug}/logistics`, hash }
}

/**
 * One record of a category: when, what (and where it goes or belongs), how much. The price is a switch: off, the
 * record is struck through and left out of every total.
 */
function CostRow({ item, counted, onToggle, withDate }: { item: CostItem; counted: boolean; onToggle: () => void; withDate: boolean }) {
  const { slug } = useTrip()
  const { lang, t } = useI18n()
  const title = item.category === 'travel' ? item.line ?? t(`budget.mode.${item.mode ?? 'other'}`) : item.name
  const sub = item.category === 'travel' ? t('budget.itemTo', { name: item.name }) : item.stop
  return (
    <div className={counted ? styles.item : `${styles.item} ${styles.excluded}`}>
      <Link className={styles.itemLink} to={itemLink(item, slug)}>
        {((withDate && item.date) || item.time) && (
          <span className={styles.itemWhen}>
            {withDate && item.date && <span className={styles.date}>{formatDate(item.date, lang, 'short')}</span>}
            {withDate && item.date && item.time && ' '}
            {item.time}
          </span>
        )}
        <span className={styles.itemName}>{title}</span>
        {sub && <span className={styles.itemSub}>{sub}</span>}
        {item.booked !== undefined && (
          <span className={styles.itemBooked}>
            <span className={styles.bookedBadge}>{t('itinerary.booked')}</span>
            {item.booked !== item.name && item.booked}
          </span>
        )}
      </Link>
      <label className={styles.itemToggle}>
        <Price amount={item.amount} />
        <input type="checkbox" checked={counted} onChange={onToggle} aria-label={t('budget.countItem', { name: title })} />
      </label>
    </div>
  )
}

/** The records under a category or a day, each with its switch in or out of the totals. */
function CostList({ label, list, excluded, withDate }: { label: string; list: CostItem[]; excluded: Costs['excluded']; withDate: boolean }) {
  return (
    <ul className={styles.items} aria-label={label}>
      {list.map((item) => (
        <li key={item.key}>
          <CostRow item={item} counted={!excluded.excluded.has(item.key)} onToggle={() => excluded.toggle(item.key)} withDate={withDate} />
        </li>
      ))}
    </ul>
  )
}

/** The total of each category; tap one to see the records that add up to it. */
function ByCategory({ items, included, excluded }: Costs) {
  const { lang, t } = useI18n()
  const total = sumOf(included)
  const rows = categories
    .map((category) => {
      const list = items.filter((item) => item.category === category)
      return { category, list, amount: sumOf(list.filter((item) => !excluded.excluded.has(item.key))) }
    })
    .filter(({ list }) => list.length > 0)
  return (
    <section>
      <h2 className={styles.heading}>{t('budget.byCategory')}</h2>
      <ul className={styles.list}>
        {rows.map(({ category, list, amount }) => (
          <li key={category}>
            <details className={styles.category}>
              <summary className={`${styles.row} ${styles.categorySummary}`}>
                <span className={styles.line}>
                  <span className={styles.disclosure}>{t(`budget.category.${category}`)}</span>
                  <Price amount={amount} />
                </span>
                <span className={styles.share}>
                  <Bar ratio={total > 0 ? amount / total : 0} />
                  <span className={styles.percent}>{formatPercent(total > 0 ? amount / total : 0, lang)}</span>
                </span>
              </summary>
              <CostList label={t(`budget.category.${category}`)} list={list} excluded={excluded} withDate />
            </details>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** The cost of each day (stops, tasks, moves); tap one to see its records, in the order of the day. */
function ByDay({ items, included, excluded }: Costs) {
  const { trip } = useTrip()
  const { lang, t } = useI18n()
  const days = trip.days.map((day) => {
    const list = items.filter((item) => !item.logistics && item.date === day.date)
    const of = (category: CostCategory) =>
      sumOf(included.filter((item) => !item.logistics && item.date === day.date && item.category === category))
    const cost = { stops: of('activities'), tasks: of('tasks'), travel: of('travel') }
    return { day, list, cost: { ...cost, total: cost.stops + cost.tasks + cost.travel } }
  })
  const max = Math.max(...days.map(({ cost }) => cost.total))
  const money = (amount: number) => formatPrice(amount, trip.trip, lang).main
  return (
    <section>
      <h2 className={styles.heading}>{t('budget.byDay')}</h2>
      <ul className={styles.list}>
        {days.map(({ day, list, cost }) => {
          const date = formatDate(day.date, lang, 'short')
          const summary = (
            <>
              <span className={styles.line}>
                <span className={list.length > 0 ? styles.disclosure : styles.noDisclosure}>
                  <span className={styles.dayName}>
                    <span className={styles.date}>{date}</span>
                    {day.title && ` ${day.title}`}
                  </span>
                </span>
                <Price amount={cost.total} />
              </span>
              <span className={styles.dayBar}>
                <Bar ratio={max > 0 ? cost.total / max : 0} />
                <span className={styles.detail}>
                  {t('budget.dayStops', { amount: money(cost.stops) })}
                  {cost.tasks > 0 && ` · ${t('budget.dayTasks', { amount: money(cost.tasks) })}`}
                  {' · '}{t('budget.dayTravel', { amount: money(cost.travel) })}
                </span>
              </span>
            </>
          )
          return (
            <li key={day.date}>
              {list.length > 0 ? (
                <details className={styles.category}>
                  <summary className={`${styles.row} ${styles.categorySummary}`}>{summary}</summary>
                  <CostList label={date} list={list} excluded={excluded} withDate={false} />
                </details>
              ) : <div className={styles.row}>{summary}</div>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function MissingPrices() {
  const { trip } = useTrip()
  const { lang, t } = useI18n()
  const missing = missingPrices(trip)
  if (missing.length === 0) return null
  const count = missing.length
  return (
    <details className={styles.missing}>
      <summary className={styles.summary}>{t(count === 1 ? 'budget.missing.one' : 'budget.missing.other', { count })}</summary>
      <ul className={styles.missingList}>
        {missing.map(({ date, time, name, leg }, i) => (
          <li key={i} className={styles.missingItem}>
            <span className={styles.date}>{formatDate(date, lang, 'short')}</span>
            {time && <span className={styles.time}>{time}</span>}
            <span>{leg ? t('budget.missingLeg', { mode: t(`budget.mode.${leg}`), name }) : name}</span>
          </li>
        ))}
      </ul>
    </details>
  )
}

/** `1 € = 170 ¥`, from the trip settings; non-breaking spaces keep it on one line. */
function rate(trip: Trip, lang: Lang): string | undefined {
  const convert = trip.trip.convertCurrency
  if (!convert) return undefined
  const one = new Intl.NumberFormat(locale(lang), {
    style: 'currency',
    currency: convert.currency,
    currencyDisplay: 'narrowSymbol',
    maximumFractionDigits: 0,
  }).format(1)
  return `${one} = ${formatPrice(convert.oneEquals, trip.trip, lang).main}`.replace(/ /g, '\u00a0')
}

function Note() {
  const { trip } = useTrip()
  const { lang, t } = useI18n()
  const currency = new Intl.DisplayNames(locale(lang), { type: 'currency' }).of(trip.trip.currency) ?? trip.trip.currency
  const rateText = rate(trip, lang)
  return (
    <p className={styles.note}>
      {t('budget.currencyNote', { currency })}
      {rateText && ` ${t('budget.rateNote', { rate: rateText })}`}
      {travelers(trip) > 1 && ` ${t('budget.perPersonNote', { count: travelers(trip) })}`}
    </p>
  )
}

export default function Budget() {
  const { slug, trip } = useTrip()
  const { t } = useI18n()
  const excluded = useExcluded(slug)
  const items = useMemo(() => costItems(trip), [trip])
  const costs: Costs = { items, included: items.filter((item) => !excluded.excluded.has(item.key)), excluded }
  return (
    <>
      <h1>{t('budget.title')}</h1>
      <Total {...costs} />
      {items.length === 0 ? <p className={styles.empty}>{t('budget.empty')}</p> : (
        <>
          <ByCategory {...costs} />
          <ByDay {...costs} />
        </>
      )}
      <MissingPrices />
      <Note />
    </>
  )
}
