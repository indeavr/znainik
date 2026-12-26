import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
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

void test('an article opens in the app under its own address', () => {
  assert.equal(
    articleInApp('inner-fire'),
    'https://azaira.bg/izvor/biblioteka/statiya/inner-fire'
  )
})
