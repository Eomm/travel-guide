import { useI18n } from '../../../i18n/i18n.ts'
import { travelers } from '../../../model/budget.ts'
import type { PriceFor } from '../../../model/trip.gen.ts'
import { usePlanner } from '../../../planner/planner.ts'
import { SelectField } from './Fields.tsx'

interface Props {
  /** Issue path of the value, e.g. `places[0].priceFor`. */
  path: string
  value: PriceFor | undefined
  onChange: (value: PriceFor | undefined) => void
}

/**
 * Whether the price next to it is per person (no value, the default) or for the whole group. Only for trips of more
 * travelers, or when already set.
 */
export default function PriceForField({ path, value, onChange }: Props) {
  const { t } = useI18n()
  const { trip } = usePlanner()
  const count = travelers(trip)
  if (count === 1 && value === undefined) return null
  const options = [
    ...(value === 'person' ? [{ value: 'person' as const, label: t('planner.priceFor.person') }] : []),
    { value: 'group' as const, label: t('planner.priceFor.group', { count }) },
  ]
  return (
    <SelectField path={path} label={t('planner.field.priceFor')} empty={t('planner.priceFor.person')} options={options}
      value={value} onChange={onChange} />
  )
}
