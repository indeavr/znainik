import assert from 'node:assert/strict'
import { test } from 'node:test'

import { type Block, type ExtendedRecordMap } from 'notion-types'

import { estimateReadTimeMinutes } from '../lib/estimate-read-time'
import { getNotionBlockValue } from '../lib/get-notion-block-value'

const words = (n: number) => Array.from({ length: n }, () => 'дума').join(' ')
const block = (
  id: string,
  type: string,
  title: string,
  content?: string[]
) => ({
  value: {
    value: { id, type, properties: { title: [[title]] }, content },
    role: 'reader'
  }
})

void test('a toggle counts by its title; the text it hides does not', () => {
  const recordMap = {
    block: {
      page: block('page', 'page', 'Статия', ['intro', 'more']),
      intro: block('intro', 'text', words(400)),
      more: block('more', 'toggle', 'Още', ['hidden']),
      hidden: block('hidden', 'text', words(1000))
    }
  } as unknown as ExtendedRecordMap
  const page = getNotionBlockValue(recordMap.block.page) as Block

  // 401 words at 200 a minute: 3 minutes, not the 8 the hidden text would make.
  assert.equal(estimateReadTimeMinutes(page, recordMap), 3)
})

void test('text inside lists and callouts still counts', () => {
  const recordMap = {
    block: {
      page: block('page', 'page', 'Статия', ['list']),
      list: block('list', 'bulleted_list', words(100), ['inner']),
      inner: block('inner', 'text', words(500))
    }
  } as unknown as ExtendedRecordMap
  const page = getNotionBlockValue(recordMap.block.page) as Block

  assert.equal(estimateReadTimeMinutes(page, recordMap), 3)
})
