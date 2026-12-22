import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { Block, Decoration, ExtendedRecordMap } from 'notion-types'

import { pageAcl } from '../lib/acl'
import { addressFromTitle } from '../lib/address-from-title'
import { articleSummaries } from '../lib/article-summaries'
import { site } from '../lib/config'
import { getCanonicalPageId } from '../lib/get-canonical-page-id'
import { getNotionBlockValue } from '../lib/get-notion-block-value'
import { namePictures } from '../lib/name-pictures'
import { settleMentions } from '../lib/settle-mentions'

const id = (digit: string) =>
  [8, 4, 4, 4, 12].map((length) => digit.repeat(length)).join('-')
const bare = (digit: string) => digit.repeat(32)

const article = id('1')
const published = id('2')
const draft = id('3')
const inside = id('4')
const heading = id('5')
const oldHeading = id('6')
const collection = id('a')

function mapOf(blocks: Partial<Block>[]): ExtendedRecordMap {
  return {
    block: Object.fromEntries(
      blocks.map((block) => [block.id, { role: 'reader', value: block }])
    ),
    collection: {
      [collection]: {
        value: {
          id: collection,
          schema: {
            title: { name: 'Name', type: 'title' },
            slug: { name: 'Slug', type: 'text' }
          }
        }
      }
    }
  } as unknown as ExtendedRecordMap
}

const row = (blockId: string, title: string, slug?: string) =>
  ({
    id: blockId,
    type: 'page',
    parent_id: collection,
    parent_table: 'collection',
    properties: { title: [[title]], ...(slug && { slug: [[slug]] }) }
  }) as Partial<Block>

const wordsOf = (recordMap: ExtendedRecordMap, blockId: string) =>
  getNotionBlockValue(recordMap.block[blockId])!.properties

void test('a page named in a sentence is a link only when it can be opened', () => {
  const line = id('7')
  const sentence: Decoration[] = [
    ['Виж '],
    ['‣', [['p', published]]],
    ['‣', [['b'], ['p', draft]]],
    ['‣', [['p', inside]]],
    ['‣', [['p', oldHeading]]]
  ]
  const recordMap = mapOf([
    { ...row(article, 'Съдба'), content: [heading, line, inside] },
    { id: heading, type: 'header', properties: { title: [['Карма 🕸️ ']] } },
    { id: line, type: 'text', properties: { title: sentence } },
    row(published, 'Публикувана'),
    row(draft, 'Още се пише'),
    {
      id: inside,
      type: 'page',
      parent_id: article,
      parent_table: 'block',
      properties: { title: [['Вътрешна']] }
    } as Partial<Block>,
    { id: oldHeading, type: 'header', properties: { title: [['Карма 🕸️']] } }
  ])

  const settled = settleMentions(recordMap, bare('1'), [
    { pageId: article },
    { pageId: published }
  ])
  assert.deepEqual(wordsOf(settled, line)?.title, [
    ['Виж '],
    ['‣', [['p', published]]],
    ['Още се пише', [['b']]],
    ['‣', [['p', inside]]],
    ['Карма 🕸️', [['a', `/${bare('1')}#${bare('5')}`]]]
  ])
  // The page itself is left as it came, for whoever else holds it.
  assert.deepEqual(wordsOf(recordMap, line)?.title, sentence)
  assert.equal(
    settleMentions(settled, article, [{ pageId: published }]),
    settled
  )
})

void test('pictures without words are named after their part of the article', () => {
  const [first, second, captioned] = [id('7'), id('8'), id('9')]
  const recordMap = mapOf([
    {
      ...row(article, 'Свобода'),
      content: [first, heading, second, captioned]
    },
    { id: first, type: 'image' },
    { id: heading, type: 'sub_header', properties: { title: [['Дъхът']] } },
    { id: second, type: 'image', properties: { source: [['x.png']] } },
    {
      id: captioned,
      type: 'image',
      properties: { caption: [['Лао Дзъ, яхнал вол']] }
    }
  ] as Partial<Block>[])

  const named = namePictures(recordMap, article)
  assert.deepEqual(wordsOf(named, first), {
    alt_text: [['Илюстрация към „Свобода“']]
  })
  assert.deepEqual(wordsOf(named, second), {
    source: [['x.png']],
    alt_text: [['Илюстрация към „Дъхът“']]
  })
  assert.deepEqual(wordsOf(named, captioned), {
    caption: [['Лао Дзъ, яхнал вол']]
  })
})

void test('an address comes from the Slug, else from the title in Latin letters', () => {
  assert.equal(addressFromTitle('Да живееш в Потока'), 'da-zhiveesh-v-potoka')
  assert.equal(
    addressFromTitle('🌀 12-те Сфери — част 2!'),
    '12-te-sferi-chast-2'
  )
  assert.equal(addressFromTitle('✨'), '')

  const recordMap = mapOf([
    row(published, 'Избора', 'choice'),
    row(draft, 'Алхимия на Храненето'),
    {
      id: inside,
      type: 'page',
      parent_id: article,
      parent_table: 'block',
      properties: { title: [['Първа крачка']] }
    } as Partial<Block>
  ])
  const address = (pageId: string) =>
    getCanonicalPageId(pageId, recordMap, { uuid: false })
  assert.equal(address(published), 'choice')
  assert.equal(address(draft), 'alhimiya-na-hraneneto')
  assert.equal(address(inside), `parva-krachka-${bare('4')}`)
})

void test('a heading or a paragraph is not a page, whatever Notion opens by its id', async () => {
  const recordMap = mapOf([
    row(published, 'Избора', 'choice'),
    { id: heading, type: 'header', properties: { title: [['Карма']] } }
  ])
  const refused = await pageAcl({ site, recordMap, pageId: bare('5') })
  assert.equal(refused?.error?.statusCode, 404)
  assert.equal(await pageAcl({ site, recordMap, pageId: published }), undefined)
})

void test('written summaries are whole where a search engine would cut them', () => {
  for (const [slug, summary] of Object.entries(articleSummaries)) {
    assert.ok(summary.length <= 160, `${slug}: ${summary.length}`)
    assert.match(summary, /[.!?]$/, slug)
  }
})
