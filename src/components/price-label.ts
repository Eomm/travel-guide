import type { I18n, MessageKey } from '../i18n/i18n.ts'
import { travelers } from '../model/budget.ts'
import type { Trip } from '../model/trip.gen.ts'

/** The label of an amount that is per person: `Totale a persona` when the trip is for more people, else `Totale`. */
export const perPersonLabel = (key: MessageKey, trip: Trip, t: I18n['t']): string =>
  travelers(trip) > 1 ? t('price.perPerson', { label: t(key) }) : t(key)
