import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

import sharp from 'sharp'

import { articleInApp } from '../lib/app-offer'
import { brand } from '../lib/brand'

const inPublic = (path: string) =>
  readFileSync(new URL(`../public${path}`, import.meta.url))
const json = <T>(path: string) => JSON.parse(inPublic(path).toString()) as T

type Manifest = { icons: { src: string; sizes: string }[] }
type Statement = {
  relation: string[]
  target: { package_name: string; sha256_cert_fingerprints: string[] }
}

void test('every mark of the site is there, in the size its pages promise', async () => {
  const promised: [string, string][] = [
    [brand.icons.tab, '32x32'],
    [brand.icons.large, '192x192'],
    [brand.icons.home, '180x180'],
    [brand.logo, '512x512'],
    [brand.preview, '1200x630']
  ]
  for (const manifest of ['/manifest.json', '/zapazeni.webmanifest']) {
    for (const { src, sizes } of json<Manifest>(manifest).icons) {
      promised.push([src, sizes])
    }
  }
  for (const [path, size] of promised) {
    const { width, height } = await sharp(inPublic(path)).metadata()
    assert.equal(`${path} ${width}x${height}`, `${path} ${size}`)
  }
})

void test('Android can see that the app and this site belong together', () => {
  const statements = json<Statement[]>('/.well-known/assetlinks.json')
  assert.equal(statements.length, 1)
  const { relation, target } = statements[0]!
  assert.deepEqual(relation, ['delegate_permission/common.handle_all_urls'])
  assert.equal(target.package_name, 'bg.azaira.izvor')
  assert.ok(target.sha256_cert_fingerprints.length)
  for (const print of target.sha256_cert_fingerprints) {
    const pairs = print.split(':')
    assert.equal(pairs.length, 32)
    assert.ok(pairs.every((pair) => /^[\dA-F]{2}$/.test(pair)))
  }
})

type Place = { '/': string; exclude?: boolean }
type Association = {
  applinks: { details: { appIDs: string[]; components: Place[] }[] }
}

/** An iPhone closes every address with a slash before it compares: /feed is read as /feed/. */
const closed = (path: string) => path.replace(/\/?$/, '/')

/** As Apple reads them: ? is one sign, * is any number of them. */
const fits = (path: string, pattern: string): boolean => {
  if (!pattern) return !path
  const [sign, rest] = [pattern[0]!, pattern.slice(1)]
  if (sign === '*') {
    return fits(path, rest) || (!!path && fits(path.slice(1), pattern))
  }
  return (
    !!path && (sign === '?' || sign === path[0]) && fits(path.slice(1), rest)
  )
}

void test('an iPhone opens the articles in the app, and the rest here', () => {
  const { applinks } = json<Association>(
    '/.well-known/apple-app-site-association'
  )
  const { appIDs, components } = applinks.details[0]!
  assert.match(appIDs.join(' '), /^[\dA-Z]{10}\.bg\.azaira\.izvor$/)
  const inApp = (path: string) => {
    // The first that fits decides.
    const place = components.find(({ '/': pattern }) =>
      fits(closed(path), pattern.endsWith('*') ? pattern : closed(pattern))
    )
    return !!place && !place.exclude
  }
  for (const path of ['/', '/statii', '/statii/2', '/inner-fire']) {
    assert.ok(inApp(path), path)
  }
  const pages = readdirSync(new URL('../pages', import.meta.url))
    .map((name) => name.replace(/\.tsx$/, ''))
    .filter((name) => !/^(\[|_|404$|api$|index$|statii$)/.test(name))
  assert.ok(pages.includes('oracle'))
  const others = pages.flatMap((name) => [`/${name}`, `/${name}/one`])
  for (const path of [...others, '/api/articles']) {
    assert.ok(!inApp(path), path)
  }
})

void test('an article opens in the app under its own address', () => {
  assert.equal(
    articleInApp('inner-fire'),
    'https://azaira.bg/izvor/biblioteka/statiya/inner-fire'
  )
})
