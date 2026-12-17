import { useState } from 'react'

const storageKey = (slug: string) => `travel-guide.budget.excluded.${slug}`

function load(slug: string): Set<string> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey(slug)) ?? '[]')
    return new Set(Array.isArray(saved) ? saved.filter((key) => typeof key === 'string') : [])
  } catch {
    return new Set()
  }
}

function save(slug: string, keys: Set<string>) {
  if (keys.size === 0) localStorage.removeItem(storageKey(slug))
  else localStorage.setItem(storageKey(slug), JSON.stringify([...keys]))
}

/**
 * The budget records left out of the totals (`CostItem.key`), remembered per trip on this device: a what-if on the
 * budget, the trip file does not change.
 */
export function useExcluded(slug: string) {
  const [excluded, setExcluded] = useState(() => load(slug))
  const update = (next: Set<string>) => {
    save(slug, next)
    setExcluded(next)
  }
  return {
    excluded,
    toggle: (key: string) => {
      const next = new Set(excluded)
      if (!next.delete(key)) next.add(key)
      update(next)
    },
    includeAll: () => update(new Set()),
  }
}
