/*
 * Извор: saved articles, readable without internet.
 *
 * Registered with scope /zapazeni (lib/offline/saved.ts), so it controls only the
 * saved list (/zapazeni) and the saved copies (/zapazeni/<slug>). The rest of the
 * site never passes through a worker: home-screen apps on iPhone can stall on every
 * request a worker handles, which is why azaira.bg's worker has no fetch handler.
 *
 * The page writes the cache (article HTML, its scripts, styles, fonts and pictures);
 * this worker only reads it.
 */
const CACHE = 'izvor-zapazeni-v1'
const LIST = '/zapazeni'
const LIST_TIMEOUT_MS = 4000

globalThis.addEventListener('install', () => globalThis.skipWaiting())
globalThis.addEventListener('activate', (event) =>
  event.waitUntil(globalThis.clients.claim())
)

globalThis.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  const sameOrigin = url.origin === globalThis.location.origin

  if (request.mode === 'navigate') {
    if (!sameOrigin) return
    if (url.pathname === LIST) event.respondWith(listPage(request))
    else if (url.pathname.startsWith(`${LIST}/`))
      event.respondWith(savedCopy(request, url))
    return
  }

  // Live data (likes, comments, analytics) always goes to the network untouched.
  if (sameOrigin ? isLiveRequest(url) : request.destination !== 'image') return
  event.respondWith(fromCache(request, url))
})

function isLiveRequest(url) {
  return /^\/(?:api|_vercel|_next\/data)\//.test(url.pathname)
}

/** The list: fresh from the network when it answers in time, else the saved one. */
async function listPage(request) {
  try {
    return await withTimeout(fetch(request), LIST_TIMEOUT_MS)
  } catch {
    const cache = await caches.open(CACHE)
    return (await cache.match(LIST)) || offlinePage()
  }
}

/** A saved copy is the point of saving: it opens from the device, online or not. */
async function savedCopy(request, url) {
  const cache = await caches.open(CACHE)
  const copy = await cache.match(url.pathname)
  if (copy) return copy
  try {
    // Not saved here: the site sends /zapazeni/<slug> on to the live article.
    return await fetch(request)
  } catch {
    return (await cache.match(LIST)) || offlinePage()
  }
}

async function fromCache(request, url) {
  const cache = await caches.open(CACHE)
  const hit = await cache.match(request, { ignoreVary: true })
  if (hit) return hit
  if (url.pathname === '/_next/image') {
    const keys = await cache.keys()
    const variant = pickImageVariant(
      url.href,
      keys.map((key) => key.url)
    )
    if (variant) {
      const saved = await cache.match(variant, { ignoreVary: true })
      if (saved) return saved
    }
  }
  return fetch(request)
}

/**
 * The browser may ask for another width of a picture than the one saved (a turned
 * phone, another window size). Any saved width of the same picture will do: the
 * widest one, since it is scaled down without loss.
 */
function pickImageVariant(requestUrl, cachedUrls) {
  const wanted = new URL(requestUrl).searchParams.get('url')
  if (!wanted) return undefined
  let best
  let bestWidth = -1
  for (const cached of cachedUrls) {
    const candidate = new URL(cached)
    if (candidate.pathname !== '/_next/image') continue
    if (candidate.searchParams.get('url') !== wanted) continue
    const width = Number(candidate.searchParams.get('w')) || 0
    if (width > bestWidth) {
      best = cached
      bestWidth = width
    }
  }
  return best
}

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (err) => {
        clearTimeout(timer)
        reject(err)
      }
    )
  })
}

function offlinePage() {
  return new Response(
    '<!doctype html><html lang="bg"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Няма връзка · Извор</title><body style="font:18px/1.6 system-ui,sans-serif;max-width:32rem;margin:15vh auto;padding:0 24px;color:#1d1a21;background:#faf7f1"><h1 style="font-size:1.6rem">Няма връзка</h1><p>Тази статия не е запазена на това устройство.</p><p><a href="/zapazeni">Към запазените статии</a></p></body></html>',
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  )
}

// For the unit tests (tests/saved-offline.test.ts), which run this file with a
// stand-in global.
globalThis.izvorSavedWorker = { pickImageVariant, isLiveRequest }
