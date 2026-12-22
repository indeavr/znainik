import assert from 'node:assert/strict'
import test from 'node:test'

import { type ExtendedRecordMap, type PageBlock } from 'notion-types'

import { articleContents } from '../lib/article-contents'

const id = (n: number) => `20000000-0000-0000-0000-00000000000${n}`

function contentsOf(headings: [type: string, text: string][]) {
  const page = {
    id: id(0),
    type: 'page',
    content: headings.map((_, index) => id(index + 1))
  } as unknown as PageBlock
  const recordMap = {
    block: Object.fromEntries(
      headings.map(([type, text], index) => [
        id(index + 1),
        {
          role: 'reader',
          value: { id: id(index + 1), type, properties: { title: [[text]] } }
        }
      ])
    )
  } as unknown as ExtendedRecordMap
  return articleContents(page, recordMap)
}

void test('the contents are the headings that say something, with their anchors', () => {
  assert.deepEqual(
    contentsOf([
      ['header', 'Съдба '],
      ['sub_header', 'Карма'],
      ['sub_header', ' '],
      ['text', 'Не е заглавие.'],
      ['header', 'Послание']
    ]),
    [
      { id: '1', text: 'Съдба', level: 0, isNumber: false },
      { id: '2', text: 'Карма', level: 1, isNumber: false },
      { id: '5', text: 'Послание', level: 0, isNumber: false }
    ].map((row) => ({ ...row, id: id(Number(row.id)).replaceAll('-', '') }))
  )
})

void test('chapters with only a number are told apart, a titled one is not', () => {
  assert.deepEqual(
    contentsOf([
      ['sub_header', '1 - Какво е Дао?'],
      ['sub_header', '2'],
      ['sub_header', '11.'],
      ['sub_header', '1984']
    ]).map(({ isNumber }) => isNumber),
    [false, true, true, false]
  )
})

void test('two headings are not worth a list', () => {
  assert.deepEqual(
    contentsOf([
      ['header', 'Начало'],
      ['header', 'Край']
    ]),
    []
  )
})
