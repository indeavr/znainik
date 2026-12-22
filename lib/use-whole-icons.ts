import * as React from 'react'

/** Small pictures beside words that say the same: of a linked site, of a page, of a callout. */
const ICONS = 'img.notion-link-mention-icon, img.notion-page-icon'

/**
 * Some of these icons come from sites that refuse them, or are gone. One that cannot be shown is
 * left out with its place, instead of standing there as a torn picture.
 */
export function useWholeIcons(pageId: string | undefined) {
  React.useEffect(() => {
    const leftOut = new Set<HTMLElement>()
    const leaveOut = (icon: HTMLElement) => {
      const place =
        icon.closest<HTMLElement>('.notion-page-icon-inline') ?? icon
      place.style.display = 'none'
      leftOut.add(place)
    }

    for (const icon of document.querySelectorAll<HTMLImageElement>(ICONS)) {
      if (icon.complete && !icon.naturalWidth) leaveOut(icon)
    }
    const onError = ({ target }: Event) => {
      if (target instanceof HTMLImageElement && target.matches(ICONS)) {
        leaveOut(target)
      }
    }
    // The event of a picture does not bubble, so it is caught on its way down.
    document.addEventListener('error', onError, true)
    return () => {
      document.removeEventListener('error', onError, true)
      for (const place of leftOut) place.style.display = ''
    }
  }, [pageId])
}
