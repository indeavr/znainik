import assert from 'node:assert/strict'
import { test } from 'node:test'

import { type ExtendedRecordMap } from 'notion-types'

import { blankSpaceOnlyParagraphs } from '../lib/blank-paragraphs'
import { getNotionBlockValue } from '../lib/get-notion-block-value'

const nbsp = String.fromCodePoint(0xa0)
const text = (id: string, title: unknown[][], content?: string[]) => ({
  value: {
    value: { id, type: 'text', properties: { title }, content },
    role: 'reader'
  }
})
const map = (blocks: Record<string, unknown>) =>
  ({ block: blocks }) as ExtendedRecordMap
const props = (recordMap: ExtendedRecordMap, id: string) =>
  getNotionBlockValue(recordMap.block[id])?.properties

void test('a paragraph of only spaces becomes an empty line; real text stays', () => {
  const before = map({
    spaces: text('spaces', [[' '], [nbsp, [['b']]], ['\n']]),
    words: text('words', [['Тук има думи.']]),
    mention: text('mention', [['‣', [['p', 'page-id']]]]),
    parent: text('parent', [[' ']], ['child'])
  })
  const after = blankSpaceOnlyParagraphs(before)

  assert.equal(props(after, 'spaces'), undefined)
  assert.deepEqual(props(after, 'words'), { title: [['Тук има думи.']] })
  assert.deepEqual(props(after, 'mention'), {
    title: [['‣', [['p', 'page-id']]]]
  })
  assert.deepEqual(props(after, 'parent'), { title: [[' ']] })
  // the block keeps its wrappers and the input is left as it was
  assert.equal(
    (after.block.spaces as { value: { role: string } }).value.role,
    'reader'
  )
  assert.deepEqual(props(before, 'spaces'), {
    title: [[' '], [nbsp, [['b']]], ['\n']]
  })
})

void test('a page without space-only paragraphs comes back unchanged', () => {
  const recordMap = map({ words: text('words', [['Текст']]) })
  assert.equal(blankSpaceOnlyParagraphs(recordMap), recordMap)
})
