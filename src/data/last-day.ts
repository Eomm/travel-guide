// The day of the itinerary last shown, per trip, for this browser tab (sessionStorage): the itinerary tab returns
// there after a visit to another tab. Opening the trip from the list (`/:slug`) still picks today or the first day.

const storageKey = (slug: string) => `travel-guide.lastDay.${slug}`

export function lastDay(slug: string): string | undefined {
  try {
    return sessionStorage.getItem(storageKey(slug)) ?? undefined
  } catch {
    return undefined
  }
}

export function saveLastDay(slug: string, date: string) {
  try {
    sessionStorage.setItem(storageKey(slug), date)
  } catch {
    // storage full or disabled: the tab opens the default day
  }
}
