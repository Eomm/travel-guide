import type { CSSProperties } from 'react'
import { useI18n } from '../i18n/i18n.ts'
import { categoryHue, categoryLabel } from '../model/places.ts'
import styles from './CategoryBadge.module.css'

/** The category of a place as a colored badge: each category its own hue, so they tell apart at a glance. */
export default function CategoryBadge({ category, className }: { category: string; className?: string }) {
  const { t } = useI18n()
  return (
    <span className={`${styles.badge} ${className ?? ''}`} style={{ '--hue': categoryHue(category) } as CSSProperties}>
      {categoryLabel(category, t)}
    </span>
  )
}
