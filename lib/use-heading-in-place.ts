import { useRouter } from 'next/router'
import * as React from 'react'

/** How long fonts and pictures may still push a heading away. */
const SETTLING_MS = 4000
const READER_MOVES = ['wheel', 'touchmove', 'pointerdown', 'keydown'] as const

/**
 * A link to a heading must end at that heading. The fonts and the pictures above it come after the
 * browser has jumped and push it away, so it is brought back until all is in place, or until the
 * reader moves the page.
 */
export function useHeadingInPlace() {
  const { asPath } = useRouter()

  React.useEffect(() => {
    let release = () => {}

    const hold = (behavior: ScrollBehavior) => {
      release()
      const heading = document.getElementById(window.location.hash.slice(1))
      if (!heading) return
      const observer = new ResizeObserver(() =>
        heading.scrollIntoView({ behavior })
      )
      observer.observe(document.body)
      const timer = setTimeout(() => release(), SETTLING_MS)
      release = () => {
        observer.disconnect()
        clearTimeout(timer)
        for (const move of READER_MOVES) {
          window.removeEventListener(move, release)
        }
      }
      for (const move of READER_MOVES) {
        window.addEventListener(move, release, { passive: true })
      }
    }

    // From another page the reader arrives at the heading; within the page the way is shown.
    hold('instant')
    const onHashChange = () => hold('auto')
    window.addEventListener('hashchange', onHashChange)
    return () => {
      release()
      window.removeEventListener('hashchange', onHashChange)
    }
  }, [asPath])
}
