import { useTrip } from '../data/trip-context.ts'
import { useI18n } from '../i18n/i18n.ts'
import { perPerson, type Priced, travelers } from '../model/budget.ts'
import { formatPrice } from '../model/format.ts'
import styles from './Price.module.css'

/** A trip price, `1.700 ¥ ≈ 10 €`: in the trip currency, then the muted conversion. Inside TripLayout only. */
export default function Price({ amount }: { amount: number }) {
  const { trip } = useTrip()
  const { lang } = useI18n()
  const price = formatPrice(amount, trip.trip, lang)
  return (
    <span className={styles.price}>
      <span className={styles.amount}>{price.main}</span>
      {price.converted && <span className={styles.converted}> {price.converted}</span>}
    </span>
  )
}

/**
 * The price of a trip item for one person. A group price (`priceFor: 'group'`) of a trip for more people also says
 * what the group pays: `24.000 ¥ ≈ 141 € a persona (48.000 ¥ per 2)`. Nothing when the item has no price.
 */
export function ItemPrice({ item }: { item: Priced }) {
  const { trip } = useTrip()
  const { lang, t } = useI18n()
  const amount = perPerson(item, trip)
  if (amount === undefined || item.price === undefined) return null
  const count = travelers(trip)
  if (item.priceFor !== 'group' || count === 1) return <Price amount={amount} />
  const total = formatPrice(item.price, trip.trip, lang).main
  return (
    <span>
      <Price amount={amount} />
      <span className={styles.converted}> {t('price.groupShare', { total, count })}</span>
    </span>
  )
}
