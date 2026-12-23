/**
 * Saving an article to read without internet, in the browser.
 *
 * The page writes one cache: the article's HTML under /zapazeni/<slug>, the
 * scripts, styles, fonts and pictures it loads, the list page (/zapazeni), and an
 * index. The worker in public/zapazeni-sw.js, scoped to /zapazeni, only reads it.
 * Nothing is registered until a reader saves something or opens the list, so the
 * rest of the site never runs through a worker.
 */
import {
  buildIdOf,
  emptyIndex,
  isStale,
  SAVED_LIST_PATH,
  type SavedArticle,
  savedCopyPath,
  type SavedIndex,
  staticAssetsInHtml,
  urlsToKeep
} from './saved-urls'

export { type SavedArticle } from './saved-urls'

const CACHE = 'izvor-zapazeni-v1'
const INDEX_URL = `${SAVED_LIST_PATH}/__index.json`
const WORKER_URL = '/zapazeni-sw.js'
const CHANGE_EVENT = 'izvor:saved-change'
const IMAGE_WAIT_MS = 15_000
const IMAGE_ACCEPT = 'image/webp,image/png,image/jpeg,image/*;q=0.8,*/*;q=0.5'
/** One dot of AVIF, the lightest format there is: a browser that opens it can keep the pictures so. */
const AVIF_DOT =
  'data:image/avif;base64,AAAAHGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZgAAAOptZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAAA5waXRtAAAAAAABAAAAImlsb2MAAAAAREAAAQABAAAAAAEOAAEAAAAAAAAAFQAAACNpaW5mAAAAAAABAAAAFWluZmUCAAAAAAEAAGF2MDEAAAAAamlwcnAAAABLaXBjbwAAABNjb2xybmNseAABAA0ABoAAAAAMYXYxQ4EgAgAAAAAUaXNwZQAAAAAAAAABAAAAAQAAABBwaXhpAAAAAAMICAgAAAAXaXBtYQAAAAAAAAABAAEEAYIDBAAAAB1tZGF0EgAKBzgABhAQ0GkyCB+QAABAAK/m'

export function canSaveOffline(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'caches' in window
  )
}

export function registerSavedWorker(): void {
  if (!canSaveOffline()) return
  void navigator.serviceWorker
    .register(WORKER_URL, { scope: SAVED_LIST_PATH })
    .catch(() => {})
}

export function onSavedChange(listener: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, listener)
  return () => window.removeEventListener(CHANGE_EVENT, listener)
}

export async function listSaved(): Promise<SavedArticle[]> {
  if (!canSaveOffline() || !(await caches.has(CACHE))) return []
  const index = await readIndex(await caches.open(CACHE))
  return index.articles.toSorted((a, b) => b.savedAt - a.savedAt)
}

export async function getSaved(slug: string): Promise<SavedArticle | null> {
  return (await listSaved()).find((article) => article.slug === slug) ?? null
}

/**
 * Saves the article open on this page: its HTML as the server sends it, what that
 * HTML and the page loaded, and every picture (lazy ones included).
 */
export async function saveArticle(
  meta: { slug: string; title: string; minutes: number },
  onProgress?: (share: number) => void
): Promise<SavedArticle> {
  registerSavedWorker()
  void navigator.storage?.persist?.().catch(() => false)
  const cache = await caches.open(CACHE)

  const html = await fetchText(`/${meta.slug}`)
  const buildId = buildIdOf(html) ?? ''
  const sameBuild = buildId === currentBuildId()
  const pictures = await articlePictures()
  const accept = await imageAccept()
  const assets = unique([
    ...staticAssetsInHtml(html),
    // Chunks loaded after the start (lazy parts of the page); only from this build,
    // or they would not match the saved HTML.
    ...(sameBuild ? loadedAssets() : [])
  ])

  let done = 0
  const total = assets.length + pictures.length + 1
  const tick = () => onProgress?.(++done / total)

  await cache.put(
    savedCopyPath(meta.slug),
    new Response(html, {
      headers: { 'Content-Type': 'text/html; charset=utf-8' }
    })
  )
  tick()
  // A missing script or style would break the copy; a missing picture only shows
  // as an empty frame, so pictures are kept on a best-effort basis.
  await inPool(assets, 6, async (url) => {
    await store(cache, url, true)
    tick()
  })
  const stored = await inPool(pictures, 4, async (url) => {
    const ok = await store(cache, url, false, accept)
    tick()
    return ok ? url : null
  })

  const shell = await saveListPage(cache)
  const cover =
    document.querySelector<HTMLImageElement>('img.notion-page-cover')
      ?.currentSrc || null
  const article: SavedArticle = {
    slug: meta.slug,
    title: meta.title,
    minutes: meta.minutes,
    cover: cover && stored.includes(cover) ? cover : null,
    savedAt: Date.now(),
    buildId,
    urls: unique([...assets, ...stored.filter((url): url is string => !!url)])
  }
  const index = await readIndex(cache)
  index.articles = [
    ...index.articles.filter((entry) => entry.slug !== meta.slug),
    article
  ]
  index.shell = shell
  await writeIndex(cache, index)
  await dropUnused(cache, index)
  window.dispatchEvent(new Event(CHANGE_EVENT))
  return article
}

export async function removeSaved(slug: string): Promise<void> {
  const cache = await caches.open(CACHE)
  const index = await readIndex(cache)
  index.articles = index.articles.filter((entry) => entry.slug !== slug)
  await writeIndex(cache, index)
  await dropUnused(cache, index)
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

/** Opening a saved article online quietly brings its copy up to date. */
export async function refreshIfStale(meta: {
  slug: string
  title: string
  minutes: number
}): Promise<void> {
  const saved = await getSaved(meta.slug)
  if (!saved || !navigator.onLine) return
  if (!isStale(saved, currentBuildId(), Date.now())) return
  await saveArticle(meta).catch(() => {})
}

/** The list page and what it loads, so /zapazeni opens without internet. */
export async function saveListPage(
  cache?: Cache
): Promise<SavedIndex['shell']> {
  const target = cache ?? (await caches.open(CACHE))
  // The query keeps the worker from answering with the copy saved before.
  const html = await fetchText(`${SAVED_LIST_PATH}?fresh=${Date.now()}`)
  const assets = staticAssetsInHtml(html)
  await target.put(
    SAVED_LIST_PATH,
    new Response(html, {
      headers: { 'Content-Type': 'text/html; charset=utf-8' }
    })
  )
  await inPool(assets, 6, (url) => store(target, url, true))
  const shell = { buildId: buildIdOf(html) ?? '', urls: assets }
  if (!cache) {
    const index = await readIndex(target)
    index.shell = shell
    await writeIndex(target, index)
    await dropUnused(target, index)
  }
  return shell
}

async function fetchText(url: string): Promise<string> {
  const response = await fetch(url, {
    credentials: 'same-origin',
    cache: 'no-cache',
    headers: { Accept: 'text/html' }
  })
  if (!response.ok) throw new Error(`${url}: ${response.status}`)
  return response.text()
}

/** Stores one address; static files never change, so a stored one is kept. */
async function store(
  cache: Cache,
  url: string,
  required: boolean,
  accept?: string
): Promise<boolean> {
  try {
    const target = new URL(url, location.origin)
    const sameOrigin = target.origin === location.origin
    if (sameOrigin && (await cache.match(target.href, { ignoreVary: true })))
      return true
    const response = sameOrigin
      ? await fetch(target.href, {
          credentials: 'same-origin',
          headers: accept ? { Accept: accept } : undefined
        })
      : await fetchOtherSite(target.href)
    if (response.type !== 'opaque' && !response.ok)
      throw new Error(`${url}: ${response.status}`)
    await cache.put(target.href, response)
    return true
  } catch (err) {
    if (required) throw err
    return false
  }
}

/**
 * The pictures that come straight from Notion (the moving ones). Its host allows no
 * reading from other sites, so they are kept as they come: the page can show them,
 * but not look inside.
 */
function fetchOtherSite(url: string): Promise<Response> {
  return fetch(url, { mode: 'no-cors', credentials: 'omit' })
}

/** The formats this browser shows, the lightest first. */
async function imageAccept(): Promise<string> {
  const dot = new Image()
  dot.src = AVIF_DOT
  const avif = await dot.decode().then(
    () => true,
    () => false
  )
  return avif ? `image/avif,${IMAGE_ACCEPT}` : IMAGE_ACCEPT
}

/**
 * The pictures of the page, each in the size the browser picks for this screen, as it
 * will again when it opens the saved copy.
 */
async function articlePictures(): Promise<string[]> {
  const images = [
    ...document.querySelectorAll<HTMLImageElement>(
      'img.notion-page-cover, .notion-page-content img, .zn-related img'
    )
  ]
  for (const image of images) {
    if (image.loading === 'lazy') image.loading = 'eager'
  }
  await Promise.all(images.map(loaded))
  return unique(
    images
      .map((image) => image.currentSrc || image.src)
      .filter((src) => /^https?:/.test(src))
  )
}

function loaded(image: HTMLImageElement): Promise<void> {
  if (image.complete && image.currentSrc) return Promise.resolve()
  return new Promise((resolve) => {
    const finish = () => resolve()
    image.addEventListener('load', finish, { once: true })
    image.addEventListener('error', finish, { once: true })
    window.setTimeout(finish, IMAGE_WAIT_MS)
  })
}

function loadedAssets(): string[] {
  return performance
    .getEntriesByType('resource')
    .map((entry) => new URL(entry.name))
    .filter(
      (url) =>
        url.origin === location.origin &&
        url.pathname.startsWith('/_next/static/')
    )
    .map((url) => url.pathname + url.search)
}

async function readIndex(cache: Cache): Promise<SavedIndex> {
  const response = await cache.match(INDEX_URL)
  if (!response) return emptyIndex()
  try {
    const index = (await response.json()) as SavedIndex
    return index?.version === 1 ? index : emptyIndex()
  } catch {
    return emptyIndex()
  }
}

async function writeIndex(cache: Cache, index: SavedIndex): Promise<void> {
  await cache.put(
    INDEX_URL,
    new Response(JSON.stringify(index), {
      headers: { 'Content-Type': 'application/json' }
    })
  )
}

/** Deletes what no saved article and not the list needs any more. */
async function dropUnused(cache: Cache, index: SavedIndex): Promise<void> {
  const keep = urlsToKeep(index, location.origin, INDEX_URL)
  for (const request of await cache.keys()) {
    if (!keep.has(request.url)) await cache.delete(request)
  }
}

async function inPool<T, R>(
  items: T[],
  size: number,
  run: (item: T) => Promise<R>
): Promise<R[]> {
  const results = Array.from<R>({ length: items.length })
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const at = next++
      results[at] = await run(items[at]!)
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, worker)
  )
  return results
}

function unique(urls: string[]): string[] {
  return [...new Set(urls)]
}

/** The build this page runs, from Next's page data. */
function currentBuildId(): string | null {
  return (
    (window as { __NEXT_DATA__?: { buildId?: string } }).__NEXT_DATA__
      ?.buildId ?? null
  )
}
