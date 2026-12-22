import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { Block, ExtendedRecordMap } from 'notion-types'

import { pageAcl } from '../lib/acl'
import { domain, environment, rootNotionPageId, site } from '../lib/config'
import { db } from '../lib/db'
import { mapImageUrl } from '../lib/map-image-url'
import { search } from '../lib/notion'
import { notion } from '../lib/notion-api'
import { withNotionRetry } from '../lib/notion-retry'
import { resolveNotionPage } from '../lib/resolve-notion-page'

void test('Notion images use the working host while external and local images keep their URLs', () => {
  const block = {
    id: '11111111-1111-1111-1111-111111111111',
    parent_table: 'collection'
  } as Block
  assert.match(
    mapImageUrl('attachment:cover.png', block)!,
    /^https:\/\/app\.notion\.com\/image\//
  )
  assert.equal(
    mapImageUrl('https://images.unsplash.com/photo-test', block),
    'https://images.unsplash.com/photo-test'
  )
  assert.equal(
    mapImageUrl('/logo/logo-circle.png', block),
    '/logo/logo-circle.png'
  )
})

void test('ACL validates the requested page, not whichever record happens to be first', async () => {
  const pageId = '11111111-1111-1111-1111-111111111111'
  const recordMap = {
    block: {
      other: { value: { id: 'other', type: 'page', space_id: 'allowed' } },
      [pageId]: { value: { id: pageId, type: 'page', space_id: 'foreign' } }
    }
  } as unknown as ExtendedRecordMap
  const result = await pageAcl({
    site: { ...site, rootNotionSpaceId: 'allowed' },
    pageId,
    recordMap
  })
  assert.equal(result?.error?.statusCode, 404)
})

void test('only pages from the library’s own Notion workspace open', async () => {
  const pageId = '11111111-1111-1111-1111-111111111111'
  const open = (space_id: string) =>
    pageAcl({
      site,
      pageId,
      recordMap: {
        block: { [pageId]: { value: { id: pageId, type: 'page', space_id } } }
      } as unknown as ExtendedRecordMap
    })
  const foreign = await open('22222222-2222-2222-2222-222222222222')
  assert.equal(foreign?.error?.statusCode, 404)
  // Written the way Notion writes it in every block of the library.
  assert.equal(await open('a4e2eff3-9fda-4c77-a752-c23e8306a35e'), undefined)
})

void test('an id that Notion shows to nobody is a 404, while an article keeps its last good copy', async (t) => {
  const pageId = '11111111-1111-1111-1111-111111111111'
  const answers = [
    async () => ({ recordMap: { __version__: 3 } }),
    async () => {
      throw Object.assign(new Error('400 Bad Request'), { statusCode: 400 })
    }
  ]
  await db.set(`uri-to-page-id:${domain}:${environment}:statiya`, pageId)
  for (const answer of answers) {
    const asked = t.mock.method(notion, 'getPageRaw', answer as never)
    const props = await resolveNotionPage(domain, `ime-${pageId}`)
    assert.equal(props.error?.statusCode, 404)
    await assert.rejects(resolveNotionPage(domain, 'statiya'))
    assert.equal(asked.mock.callCount(), 2)
    asked.mock.restore()
  }
})

void test('the Notion search never leaves the library', async (t) => {
  const asked = t.mock.method(notion, 'search', (async () => ({})) as never)
  await search({ query: 'дао', ancestorId: '7875426197cf461698809def95960ebf' })
  assert.deepEqual(asked.mock.calls[0]?.arguments, [
    { query: 'дао', ancestorId: rootNotionPageId }
  ])
})

void test('an explicitly unpublished page is refused', async () => {
  const pageId = '11111111-1111-1111-1111-111111111111'
  const recordMap = {
    block: {
      [pageId]: {
        value: {
          id: pageId,
          type: 'page',
          parent_table: 'collection',
          parent_id: 'collection',
          properties: { public: [['No']] }
        }
      }
    },
    collection: {
      collection: {
        value: {
          id: 'collection',
          schema: { public: { name: 'Public', type: 'checkbox' } }
        }
      }
    }
  } as unknown as ExtendedRecordMap
  const result = await pageAcl({ site, pageId, recordMap })
  assert.equal(result?.error?.statusCode, 404)
})

void test('rate-limit retries remain bounded', async (t) => {
  t.mock.method(Math, 'random', () => 0)
  let attempts = 0
  await assert.rejects(
    withNotionRetry(
      async () => {
        attempts++
        throw new Error('429 Too Many Requests')
      },
      { retries: 3, baseDelayMs: 1, maxDelayMs: 1 }
    ),
    /429/
  )
  assert.equal(attempts, 3)
})
