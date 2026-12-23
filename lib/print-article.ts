/**
 * Printing an article, or saving it as a PDF from the print dialog.
 *
 * styles/print.css lays the page out for paper. Before the dialog opens, the
 * text is made whole: closed toggles open (on paper nothing can be tapped open),
 * every picture loads, and a dark theme gives way to the light one. The toggles
 * and the theme come back when the dialog closes. Ctrl+P / ⌘P gets the same,
 * minus the wait for pictures, which the browser does not allow.
 */

const PICTURE_WAIT_MS = 6000
/** Across a page of A4 this is about 300 dots to the inch: as sharp as the letters. */
const PAPER_DOTS = 2048

let restore: (() => void) | null = null

function prepare(): void {
  if (restore) return
  const closed = [
    ...document.querySelectorAll<HTMLDetailsElement>(
      '.notion-page-content details:not([open])'
    )
  ]
  for (const toggle of closed) toggle.open = true

  // The site and the Notion renderer each mark the dark theme on their own root.
  const dark = [...document.querySelectorAll('.dark-mode')]
  for (const element of dark)
    element.classList.replace('dark-mode', 'light-mode')

  restore = () => {
    for (const toggle of closed) toggle.open = false
    for (const element of dark)
      element.classList.replace('light-mode', 'dark-mode')
    restore = null
  }
}

function finish(): void {
  restore?.()
}

export async function printArticle(): Promise<void> {
  prepare()
  const pictures = [
    ...document.querySelectorAll<HTMLImageElement>(
      'img.notion-page-cover, .notion-page-content img'
    )
  ]
  for (const picture of pictures) {
    if (picture.loading === 'lazy') picture.loading = 'eager'
    if (picture.srcset) {
      picture.sizes = `${Math.floor(PAPER_DOTS / window.devicePixelRatio)}px`
    }
  }
  // The browser starts on the new sizes a moment later.
  await new Promise((resolve) => window.setTimeout(resolve))
  await Promise.race([
    Promise.all(pictures.map(loaded)),
    new Promise((resolve) => window.setTimeout(resolve, PICTURE_WAIT_MS))
  ])
  window.print()
  // Browsers that block inside print() are done by now; the others fire afterprint.
  if (!('onafterprint' in window)) finish()
}

function loaded(picture: HTMLImageElement): Promise<void> {
  if (picture.complete) return Promise.resolve()
  return new Promise((resolve) => {
    picture.addEventListener('load', () => resolve(), { once: true })
    picture.addEventListener('error', () => resolve(), { once: true })
  })
}

/** Ctrl+P / ⌘P on an article page; returns the cleanup for an effect. */
export function watchPrinting(): () => void {
  window.addEventListener('beforeprint', prepare)
  window.addEventListener('afterprint', finish)
  return () => {
    window.removeEventListener('beforeprint', prepare)
    window.removeEventListener('afterprint', finish)
  }
}
