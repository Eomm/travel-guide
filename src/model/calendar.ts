// "Add to Google Calendar" links (event template URL: no API key, opens the Calendar app or site).

/** `YYYYMMDD` of a `YYYY-MM-DD` date moved by `days`. */
function compact(date: string, days = 0): string {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10).replaceAll('-', '')
}

/** Link that opens a new all-day event on `date` (`YYYY-MM-DD`) in Google Calendar. */
export function allDayEventUrl(title: string, date: string, details?: string): string {
  const params = new URLSearchParams({ action: 'TEMPLATE', text: title, dates: `${compact(date)}/${compact(date, 1)}` })
  if (details) params.set('details', details)
  return `https://calendar.google.com/calendar/render?${params}`
}
