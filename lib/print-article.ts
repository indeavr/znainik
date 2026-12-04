/**
 * Printing an article, or saving it as a PDF from the print dialog.
 *
 * styles/print.css lays the page out for paper. Before the dialog opens, the
 * text is made whole: closed toggles open (on paper nothing can be tapped open),
 * every picture loads, and a dark theme gives way to the light one. The toggles
 * and the theme come back when the dialog closes. Ctrl+P / ⌘P gets the same,
 * minus the wait for pictures, which the browser does not allow.
 *
 * Pictures further down are blurred placeholders until they scroll into view, and
 * their real address is only in the server's HTML (in a <noscript> the browser
 * empties), so it is read from there: the live page, or the saved copy offline.
 */

const PICTURE_WAIT_MS = 6000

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
  }
  await revealPlaceholders(pictures).catch(() => {})
  await Promise.race([
    Promise.all(pictures.map(loaded)),
    new Promise((resolve) => window.setTimeout(resolve, PICTURE_WAIT_MS))
  ])
  window.print()
  // Browsers that block inside print() are done by now; the others fire afterprint.
  if (!('onafterprint' in window)) finish()
}

/** Gives each blurred placeholder the address the server meant for it. */
async function revealPlaceholders(pictures: HTMLImageElement[]): Promise<void> {
  const placeholders = pictures.filter((picture) =>
    picture.src.startsWith('data:')
  )
  if (placeholders.length === 0) return
  const html = await serverHtml()
  if (!html) return
  const page = new DOMParser().parseFromString(html, 'text/html')
  for (const picture of placeholders) {
    const block = [
      ...(picture.closest('[class*="notion-block-"]')?.classList ?? [])
    ].find((name) => name.startsWith('notion-block-'))
    // DOMParser runs no scripts, so <noscript> holds a real <img> there.
    const real = block
      ? page.querySelector<HTMLImageElement>(`.${block} noscript img`)
      : null
    const src = real?.getAttribute('src')
    if (!real || !src) continue
    picture.style.filter = ''
    picture.style.backgroundImage = ''
    picture.srcset = real.getAttribute('srcset') ?? ''
    picture.src = src
  }
}

/** This page as the server sent it; a saved copy is read from the device. */
async function serverHtml(): Promise<string | null> {
  try {
    if (location.pathname.startsWith('/zapazeni/') && 'caches' in window) {
      const saved = await caches.match(location.pathname)
      if (saved) return await saved.text()
    }
    const response = await fetch(location.pathname, {
      credentials: 'same-origin'
    })
    return response.ok ? await response.text() : null
  } catch {
    return null
  }
}

function loaded(picture: HTMLImageElement): Promise<void> {
  if (picture.complete && !picture.src.startsWith('data:'))
    return Promise.resolve()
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
