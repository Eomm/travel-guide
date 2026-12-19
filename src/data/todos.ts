// The things to do before the trip ticked on this device (localStorage), per trip: the trip file says what is
// done, the site can change it here without touching the file. Only the todos that differ from the file are saved,
// so a value the file catches up with is dropped.
import { useState } from 'react'

/** Todo id → done, for the todos whose state differs from the trip file. */
type Ticks = Record<string, boolean>

interface TodoState {
  id: string
  done?: boolean
}

const storageKey = (slug: string) => `travel-guide.todos.${slug}`

export function loadTicks(slug: string): Ticks {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey(slug)) ?? '{}')
    if (typeof saved !== 'object' || saved === null || Array.isArray(saved)) return {}
    return Object.fromEntries(Object.entries(saved).filter(([, done]) => typeof done === 'boolean')) as Ticks
  } catch {
    return {}
  }
}

function saveTicks(slug: string, ticks: Ticks) {
  try {
    if (Object.keys(ticks).length === 0) localStorage.removeItem(storageKey(slug))
    else localStorage.setItem(storageKey(slug), JSON.stringify(ticks))
  } catch {
    // storage full or disabled: the tick lasts until the page is left
  }
}

/** The ticks that still differ from the file (unknown ids and values the file now has are left out). */
function prune(ticks: Ticks, todos: TodoState[]): Ticks {
  const fileDone = new Map(todos.map((todo) => [todo.id, todo.done ?? false]))
  return Object.fromEntries(Object.entries(ticks).filter(([id, done]) => fileDone.has(id) && fileDone.get(id) !== done))
}

/** Whether a todo is done: the tick on this device, else the file. */
export const isDone = (todo: TodoState, ticks: Ticks) => ticks[todo.id] ?? todo.done ?? false

/** How many of `todos` are done on this device. */
export const countDone = (todos: TodoState[], ticks: Ticks) => todos.filter((todo) => isDone(todo, ticks)).length

/** The todos of a trip with the ticks of this device; `toggle` ticks or unticks one and saves it. */
export function useTodoTicks(slug: string, todos: TodoState[]) {
  const [ticks, setTicks] = useState(() => {
    const saved = loadTicks(slug)
    const pruned = prune(saved, todos)
    if (Object.keys(pruned).length !== Object.keys(saved).length) saveTicks(slug, pruned)
    return pruned
  })
  return {
    ticks,
    /** Some todo is ticked differently from the file. */
    changed: Object.keys(ticks).length > 0,
    toggle: (todo: TodoState) => {
      const next = prune({ ...ticks, [todo.id]: !isDone(todo, ticks) }, todos)
      saveTicks(slug, next)
      setTicks(next)
    },
  }
}
