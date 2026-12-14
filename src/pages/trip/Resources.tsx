// `/:slug/resources`: the trip resources (maps, documents, links), grouped by type, with their description
// and the places they are linked to.
import { Link } from 'react-router'
import { useTrip } from '../../data/trip-context.ts'
import { useI18n } from '../../i18n/i18n.ts'
import ResourceLink from '../../components/ResourceLink.tsx'
import { resourceTypes } from '../../model/resources.ts'
import styles from './Resources.module.css'
import Markdown from '../../components/Markdown.tsx'

export default function Resources() {
  const { slug, trip } = useTrip()
  const { t } = useI18n()
  const resources = trip.resources ?? []
  const places = new Map(trip.places.map((place) => [place.id, place]))
  const groups = resourceTypes
    .map((type) => ({ type, items: resources.filter((resource) => resource.type === type) }))
    .filter((group) => group.items.length > 0)

  return (
    <>
      <h1>{t('resources.title')}</h1>
      {groups.length === 0 && <p className={styles.empty}>{t('resources.empty')}</p>}
      {groups.map(({ type, items }) => (
        <section key={type} className={styles.section}>
          <h2 className={styles.heading}>{t(`resources.type.${type}`)}</h2>
          <ul className={styles.list}>
            {items.map((resource) => {
              const linked = (resource.placeIds ?? []).map((id) => places.get(id)).filter((place) => !!place)
              return (
                <li key={resource.id} id={`resource-${resource.id}`} className={styles.card}>
                  <ResourceLink resource={resource} className={styles.link} />
                  {resource.description && <Markdown className={styles.description} text={resource.description} />}
                  {linked.length > 0 && (
                    <div className={styles.places}>
                      <span className={styles.placesLabel}>{t('resources.places')}</span>
                      <ul className={styles.chips}>
                        {linked.map((place) => (
                          <li key={place.id}>
                            <Link to={`/${slug}/places/${encodeURIComponent(place.id)}`} className={styles.chip}>
                              {place.name}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </>
  )
}
