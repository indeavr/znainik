import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import {
  articleSlugFromPath,
  buildIdOf,
  emptyIndex,
  isStale,
  pictureUrlsInHtml,
  type SavedIndex,
  staticAssetsInHtml,
  urlsToKeep
} from '../lib/offline/saved-urls'

interface WorkerHelpers {
  pickImageVariant: (url: string, cached: string[]) => string | undefined
  isLiveRequest: (url: URL) => boolean
}

// The worker is a plain script for the browser; run it with a stand-in global.
const worker = (() => {
  const source = readFileSync(
    new URL('../public/zapazeni-sw.js', import.meta.url),
    'utf8'
  )
  const scope = {
    addEventListener: () => {},
    location: new URL('https://izvor.azaira.bg/'),
    izvorSavedWorker: undefined as WorkerHelpers | undefined
  }
  // eslint-disable-next-line no-new-func
  new Function('globalThis', source)(scope)
  return scope.izvorSavedWorker!
})()

const picture = (url: string, w: number) =>
  `https://izvor.azaira.bg/_next/image?url=${encodeURIComponent(url)}&w=${w}&q=75`

const live = (path: string) =>
  worker.isLiveRequest(new URL(path, 'https://izvor.azaira.bg'))

void test('an article path gives its slug, live or saved; other pages none', () => {
  assert.equal(articleSlugFromPath('/kenosis'), 'kenosis')
  assert.equal(articleSlugFromPath('/zapazeni/kenosis'), 'kenosis')
  assert.equal(
    articleSlugFromPath('/%D0%B8%D0%B7%D0%B2%D0%BE%D1%80'),
    '%D0%B8%D0%B7%D0%B2%D0%BE%D1%80'
  )
  assert.equal(articleSlugFromPath('/zapazeni'), null)
  assert.equal(articleSlugFromPath('/zapazeni/'), null)
  assert.equal(articleSlugFromPath('/tags/dao'), null)
  assert.equal(articleSlugFromPath('/'), null)
})

void test('the static files a page loads are found once each, in order', () => {
  const html = [
    '<link rel="preload" href="/_next/static/media/noah.woff2" as="font"/>',
    '<link rel="stylesheet" href="/_next/static/css/a1.css"/>',
    '<script src="/_next/static/chunks/main-1.js" defer></script>',
    '<script src="/_next/static/chunks/main-1.js" defer></script>',
    '<script src="/_next/static/abc/_buildManifest.js?v=1&amp;x=2"></script>',
    '<style>@font-face{src:url(/_next/static/media/inter.woff2)}</style>',
    '<img src="/logo/logo.png"/>',
    '<script id="__NEXT_DATA__">{"buildId":"abc","page":"/[pageId]"}</script>'
  ].join('')
  assert.deepEqual(staticAssetsInHtml(html), [
    '/_next/static/media/noah.woff2',
    '/_next/static/css/a1.css',
    '/_next/static/chunks/main-1.js',
    '/_next/static/abc/_buildManifest.js?v=1&x=2',
    '/_next/static/media/inter.woff2'
  ])
  assert.equal(buildIdOf(html), 'abc')
  assert.equal(buildIdOf('<html></html>'), null)
})

void test('cleaning up keeps exactly what saved articles and the list need', () => {
  const index: SavedIndex = {
    ...emptyIndex(),
    shell: { buildId: 'b1', urls: ['/_next/static/chunks/pages/zapazeni.js'] },
    articles: [
      {
        slug: 'kenosis',
        title: 'Кеносис',
        minutes: 26,
        cover: null,
        savedAt: 1,
        buildId: 'b1',
        urls: [
          '/_next/static/chunks/main.js',
          'https://app.notion.com/image/attachment%3Aa?table=block'
        ]
      }
    ]
  }
  const origin = 'https://izvor.azaira.bg'
  assert.deepEqual(
    [...urlsToKeep(index, origin, '/zapazeni/__index.json')].toSorted(),
    [
      'https://app.notion.com/image/attachment%3Aa?table=block',
      `${origin}/_next/static/chunks/main.js`,
      `${origin}/_next/static/chunks/pages/zapazeni.js`,
      `${origin}/zapazeni`,
      `${origin}/zapazeni/__index.json`,
      `${origin}/zapazeni/kenosis`
    ]
  )
})

void test('a saved copy is refreshed after a new build or a few days', () => {
  const day = 24 * 60 * 60 * 1000
  const saved = { savedAt: 10 * day, buildId: 'b1' }
  assert.equal(isStale(saved, 'b1', 11 * day), false)
  assert.equal(isStale(saved, 'b2', 11 * day), true)
  assert.equal(isStale(saved, 'b1', 14 * day), true)
  assert.equal(isStale(saved, null, 11 * day), false)
})

void test('the worker serves the widest saved width of the same picture', () => {
  const a = 'https://app.notion.com/image/attachment%3Aa'
  const b = 'https://app.notion.com/image/attachment%3Ab'
  const cached = [picture(a, 828), picture(a, 1920), picture(b, 3840)]
  assert.equal(
    worker.pickImageVariant(picture(a, 1080), cached),
    picture(a, 1920)
  )
  assert.equal(
    worker.pickImageVariant(picture('https://example.com/c.png', 640), cached),
    undefined
  )
  assert.equal(
    worker.pickImageVariant('https://izvor.azaira.bg/logo/a.png', cached),
    undefined
  )
})

void test('the worker leaves live data to the network', () => {
  assert.equal(live('/api/likes?id=1'), true)
  assert.equal(live('/api/comments'), true)
  assert.equal(live('/_next/data/b1/kenosis.json'), true)
  assert.equal(live('/_vercel/insights/script.js'), true)
  assert.equal(live('/_next/static/chunks/main.js'), false)
  assert.equal(live('/_next/image?url=x&w=64&q=75'), false)
  assert.equal(live('/logo/logo-circle.png'), false)
})

const pictureAt = (name: string, w: number) =>
  `/_next/image?url=https%3A%2F%2Fapp.notion.com%2Fimage%2F${name}&amp;w=${w}&amp;q=75`

const plain = (url: string) => url.replaceAll('&amp;', '&')

void test('each optimised picture is saved once, in the size this screen loads', () => {
  const html = [
    `<img srcSet="${pictureAt('a', 1200)} 1x, ${pictureAt('a', 3840)} 2x" src="${pictureAt('a', 3840)}"/>`,
    `<noscript><img srcSet="${pictureAt('b', 828)} 1x, ${pictureAt('b', 1920)} 2x"/></noscript>`,
    `<link rel="preload" as="image" imageSrcSet="${pictureAt('a', 1200)} 1x, ${pictureAt('a', 3840)} 2x"/>`,
    `<img srcset="${pictureAt('c', 640)} 640w, ${pictureAt('c', 1080)} 1080w, ${pictureAt('c', 1920)} 1920w"/>`,
    '<img srcset="/logo/a.png 1x, /logo/a@2x.png 2x"/>'
  ].join('')
  assert.deepEqual(pictureUrlsInHtml(html, 3, 390), [
    plain(pictureAt('a', 3840)),
    plain(pictureAt('b', 1920)),
    plain(pictureAt('c', 1920))
  ])
  assert.deepEqual(pictureUrlsInHtml(html, 1, 1280), [
    plain(pictureAt('a', 1200)),
    plain(pictureAt('b', 828)),
    plain(pictureAt('c', 1920))
  ])
  assert.deepEqual(pictureUrlsInHtml(html, 1, 600), [
    plain(pictureAt('a', 1200)),
    plain(pictureAt('b', 828)),
    plain(pictureAt('c', 640))
  ])
})
