/**
 * Pure helpers for saving articles to read offline (see lib/offline/saved.ts).
 *
 * A saved article lives at /zapazeni/<slug>: the only pages the offline worker
 * (public/zapazeni-sw.js) controls. Slugs stay as they appear in the address bar,
 * percent-encoded.
 */

export const SAVED_LIST_PATH = '/zapazeni'

export const savedCopyPath = (slug: string) => `${SAVED_LIST_PATH}/${slug}`

/** The article a path shows: /<slug> live, /zapazeni/<slug> saved; else null. */
export function articleSlugFromPath(pathname: string): string | null {
  const saved = pathname.match(/^\/zapazeni\/([^/]+)\/?$/)
  if (saved) return saved[1]!
  const live = pathname.match(/^\/([^/]+)\/?$/)
  if (!live || live[1] === 'zapazeni') return null
  return live[1]!
}

/** Scripts, styles and fonts a server-rendered page loads, in order, once each. */
export function staticAssetsInHtml(html: string): string[] {
  const found = new Set<string>()
  for (const match of html.matchAll(/["'(](\/_next\/static\/[^"'()\s<>]+)/g)) {
    found.add(match[1]!.replaceAll('&amp;', '&'))
  }
  return [...found]
}

/**
 * The optimised pictures a server-rendered page shows, each in the one size this
 * screen would load. Pictures further down are listed only in their <noscript>
 * fallback until they scroll into view, so the HTML is the full list.
 */
export function pictureUrlsInHtml(
  html: string,
  pixelRatio: number,
  viewportWidth: number
): string[] {
  const found = new Set<string>()
  for (const match of html.matchAll(/srcset="([^"]+)"/gi)) {
    const candidates = match[1]!
      .replaceAll('&amp;', '&')
      .split(/,\s+/)
      .map((candidate) => {
        const [url = '', descriptor = '1x'] = candidate.trim().split(/\s+/)
        return {
          url,
          kind: descriptor.slice(-1),
          size: Number.parseFloat(descriptor)
        }
      })
      .filter((candidate) => candidate.url.startsWith('/_next/image?'))
      .toSorted((a, b) => a.size - b.size)
    if (candidates.length === 0) continue
    // 1x/2x: the density that covers this screen; widths: the width that does.
    const need =
      candidates[0]!.kind === 'w' ? viewportWidth * pixelRatio : pixelRatio
    const pick =
      candidates.find((candidate) => candidate.size >= need) ??
      candidates.at(-1)!
    found.add(pick.url)
  }
  return [...found]
}

/** The build a server-rendered page belongs to. */
export function buildIdOf(html: string): string | null {
  return html.match(/"buildId":"([^"]+)"/)?.[1] ?? null
}

export interface SavedArticle {
  slug: string
  title: string
  minutes: number
  /** The cover as it was saved, for the list. */
  cover: string | null
  savedAt: number
  buildId: string
  /** Everything the saved copy needs besides its HTML. */
  urls: string[]
}

export interface SavedIndex {
  version: 1
  articles: SavedArticle[]
  /** The list page itself, so it opens offline too. */
  shell: { buildId: string; urls: string[] } | null
}

export const emptyIndex = (): SavedIndex => ({
  version: 1,
  articles: [],
  shell: null
})

/** Every address the saved articles and the list still need, absolute. */
export function urlsToKeep(
  index: SavedIndex,
  origin: string,
  indexUrl: string
): Set<string> {
  const absolute = (url: string) => new URL(url, origin).href
  const keep = new Set([absolute(indexUrl), absolute(SAVED_LIST_PATH)])
  for (const url of index.shell?.urls ?? []) keep.add(absolute(url))
  for (const article of index.articles) {
    keep.add(absolute(savedCopyPath(article.slug)))
    for (const url of article.urls) keep.add(absolute(url))
  }
  return keep
}

/** A saved copy is refreshed when the site has changed since, or after a few days. */
export function isStale(
  article: Pick<SavedArticle, 'savedAt' | 'buildId'>,
  currentBuildId: string | null,
  now: number,
  maxAgeMs = 3 * 24 * 60 * 60 * 1000
): boolean {
  if (currentBuildId && article.buildId !== currentBuildId) return true
  return now - article.savedAt > maxAgeMs
}
