import { Link, type To } from 'react-router'
import Price from '../../components/Price.tsx'
import { perPersonLabel } from '../../components/price-label.ts'
import { transportElementId } from '../../components/travel-icons.ts'
import { useTrip } from '../../data/trip-context.ts'
import { useI18n, type Lang } from '../../i18n/i18n.ts'
import { type CostCategory, type CostItem, costItems, dayCost, missingPrices, travelers, tripCost } from '../../model/budget.ts'
import { countDays, formatDate, formatPrice, locale } from '../../model/format.ts'
import type { Trip } from '../../model/trip.gen.ts'
import Bar from './budget/Bar.tsx'
import styles from './Budget.module.css'

const formatPercent = (ratio: number, lang: Lang) =>
  new Intl.NumberFormat(locale(lang), { style: 'percent', maximumFractionDigits: 0 }).format(ratio)

function Total() {
  const { trip } = useTrip()
  const { lang, t } = useI18n()
  const { total } = tripCost(trip)
  const price = formatPrice(total, trip.trip, lang)
  const perDay = total / countDays(trip.trip.startDate, trip.trip.endDate)
  const count = travelers(trip)
  const group = formatPrice(total * count, trip.trip, lang)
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

/** One record of a category: when, what (and where it goes or belongs), how much. */
function CostRow({ item }: { item: CostItem }) {
  const { slug } = useTrip()
  const { lang, t } = useI18n()
  const title = item.category === 'travel' ? item.line ?? t(`budget.mode.${item.mode ?? 'other'}`) : item.name
  const sub = item.category === 'travel' ? t('budget.itemTo', { name: item.name }) : item.stop
  return (
    <Link className={styles.item} to={itemLink(item, slug)}>
      {item.date && (
        <span className={styles.itemWhen}>
          <span className={styles.date}>{formatDate(item.date, lang, 'short')}</span>
          {item.time && ` ${item.time}`}
        </span>
      )}
      <span className={styles.itemName}>{title}</span>
      {sub && <span className={styles.itemSub}>{sub}</span>}
      <span className={styles.itemPrice}><Price amount={item.amount} /></span>
    </Link>
  )
}

/** The total of each category; tap one to see the records that add up to it. */
function ByCategory() {
  const { trip } = useTrip()
  const { lang, t } = useI18n()
  const { total } = tripCost(trip)
  const items = costItems(trip)
  const rows = categories
    .map((category) => {
      const list = items.filter((item) => item.category === category)
      return { category, list, amount: list.reduce((sum, item) => sum + item.amount, 0) }
    })
    .filter(({ amount }) => amount > 0)
  return (
    <section>
      <h2 className={styles.heading}>{t('budget.byCategory')}</h2>
      <ul className={styles.list}>
        {rows.map(({ category, list, amount }) => (
          <li key={category}>
            <details className={styles.category}>
              <summary className={`${styles.row} ${styles.categorySummary}`}>
                <span className={styles.line}>
                  <span className={styles.categoryName}>{t(`budget.category.${category}`)}</span>
                  <Price amount={amount} />
                </span>
                <span className={styles.share}>
                  <Bar ratio={amount / total} />
                  <span className={styles.percent}>{formatPercent(amount / total, lang)}</span>
                </span>
              </summary>
              <ul className={styles.items} aria-label={t(`budget.category.${category}`)}>
                {list.map((item, i) => (
                  <li key={i}>
                    <CostRow item={item} />
                  </li>
                ))}
              </ul>
            </details>
          </li>
        ))}
      </ul>
    </section>
  )
}

function ByDay() {
  const { slug, trip } = useTrip()
  const { lang, t } = useI18n()
  const days = trip.days.map((day) => ({ day, cost: dayCost(day, trip) }))
  const max = Math.max(...days.map(({ cost }) => cost.total))
  const money = (amount: number) => formatPrice(amount, trip.trip, lang).main
  return (
    <section>
      <h2 className={styles.heading}>{t('budget.byDay')}</h2>
      <ul className={styles.list}>
        {days.map(({ day, cost }) => (
          <li key={day.date}>
            <Link className={`${styles.row} ${styles.dayLink}`} to={{ pathname: `/${slug}`, hash: `day-${day.date}` }}>
              <div className={styles.line}>
                <span className={styles.dayName}>
                  <span className={styles.date}>{formatDate(day.date, lang, 'short')}</span>
                  {day.title && ` ${day.title}`}
                </span>
                <Price amount={cost.total} />
              </div>
              <Bar ratio={max > 0 ? cost.total / max : 0} />
              <div className={styles.detail}>
                {t('budget.dayStops', { amount: money(cost.stops) })}
                {cost.tasks > 0 && ` · ${t('budget.dayTasks', { amount: money(cost.tasks) })}`}
                {' · '}{t('budget.dayTravel', { amount: money(cost.travel) })}
              </div>
            </Link>
          </li>
        ))}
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
  const { trip } = useTrip()
  const { t } = useI18n()
  const empty = tripCost(trip).total === 0
  return (
    <>
      <h1>{t('budget.title')}</h1>
      <Total />
      {empty ? <p className={styles.empty}>{t('budget.empty')}</p> : (
        <>
          <ByCategory />
          <ByDay />
        </>
      )}
      <MissingPrices />
      <Note />
    </>
  )
}
