import { useEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router'

/**
 * A new page starts from the top: BrowserRouter keeps the window scroll of the previous page (e.g. from the
 * itinerary to the resources tab). Not on back/forward, where the browser restores the position, and not with a
 * hash, which the page scrolls to itself.
 */
export default function ScrollToTop() {
  const { pathname, hash } = useLocation()
  const navigationType = useNavigationType()
  useEffect(() => {
    if (navigationType !== 'POP' && !hash) window.scrollTo(0, 0)
  }, [pathname, hash, navigationType])
  return null
}
