import assert from 'node:assert/strict'
import test from 'node:test'

import { type ExtendedRecordMap } from 'notion-types'

import { articleSections } from '../lib/search/article-text'
import {
  answerQuery,
  createSearchIndex,
  type SearchDocument
} from '../lib/search/search'
import {
  lettersApart,
  searchTerms,
  soundOf,
  splitText,
  stemOf,
  toCyrillic
} from '../lib/search/words'

const document = (
  slug: string,
  title: string,
  sections: [heading: string, text: string][] = []
): SearchDocument => ({
  slug,
  title,
  topics: [],
  description: '',
  sections: sections.map(([heading, text], index) => ({
    id: heading ? `${slug}-${index}` : '',
    title: heading,
    text
  }))
})

const index = createSearchIndex([
  document('ogan', 'Събуди Огъня', [
    ['', 'Нашият огън е нашето внимание.'],
    [
      'Какво краде вниманието',
      'Транс и мантри нямат център.\nВ медитацията има център, а стресът го губи.'
    ]
  ]),
  document('shams', '40-те Правила на Шамс', [
    ['Правило 7: Самота', 'Можеш да видиш Божието присъствие в другия.'],
    ['Правило 15: Божието Дело', 'Бог се е захванал да довърши делото ти.']
  ]),
  document('mir', 'Пътят на светлината', [
    ['', 'Търсим вътрешен мир, а той е лампа, която свети отвътре.']
  ]),
  document('wuwei', 'Wu Wei и изкуството на почивката', [
    ['', 'Не-действието не е бездействие.']
  ])
])
const slugs = (query: string) =>
  answerQuery(index, query).matches.map(({ slug }) => slug)

void test('the forms of a word have the same stem, other words do not', () => {
  for (const forms of [
    ['медитация', 'медитацията', 'медитации'],
    ['вътрешен', 'вътрешна', 'вътрешния', 'вътрешното'],
    ['свят', 'света', 'светове'],
    ['стрес', 'стреса', 'стресът'],
    ['любов', 'любовта'],
    ['монах', 'монаси'],
    ['път', 'пътя', 'пътят', 'пътища']
  ]) {
    assert.equal(new Set(forms.map(stemOf)).size, 1, forms.join(', '))
  }
  assert.notEqual(stemOf('цяла'), stemOf('цел'))
  assert.notEqual(stemOf('места'), stemOf('мес'))
})

void test('a question is what its telling words are', () => {
  assert.deepEqual(searchTerms('Как да се справя със стреса?'), ['стреса'])
  assert.deepEqual(searchTerms('да'), ['да'])
})

void test('Latin typing sounds like the Bulgarian word', () => {
  for (const [typed, word] of [
    ['meditacia', 'медитация'],
    ['meditaciq', 'медитация'],
    ['6tastie', 'щастие'],
    ['lubov', 'любов'],
    ['jivot', 'живот']
  ] as const) {
    assert.equal(soundOf(toCyrillic(typed)), soundOf(word), typed)
  }
})

void test('two letters in the wrong order are one mistake', () => {
  assert.equal(lettersApart('спокойсвие', 'спокойствие', 2), 1)
  assert.equal(lettersApart('внемание', 'внимание', 2), 1)
  assert.equal(lettersApart('вниамние', 'внимание', 2), 1)
  assert.equal(lettersApart('огън', 'внимание', 2), 3)
})

void test('text can be cut into words and put together again', () => {
  const text = '— „Ѝ каза“, т.е. 2 пъти… '
  const parts = splitText(text)
  assert.equal(parts.map((part) => part.text).join(''), text)
  assert.ok(parts.some(({ word }) => word === 'и'))
})

void test('an article is found by any form of a word in its text', () => {
  assert.deepEqual(slugs('медитации'), ['ogan'])
  assert.deepEqual(slugs('Как да се справя със стреса?'), ['ogan'])
  assert.deepEqual(slugs('вътрешен мир'), ['mir'])
  assert.deepEqual(slugs('meditacia'), ['ogan'])
  assert.deepEqual(slugs('у вей'), ['wuwei'])
  assert.deepEqual(slugs('готварство'), [])
})

void test('the excerpt is where the most of the words are, under its heading', () => {
  assert.deepEqual(answerQuery(index, 'божието дело').matches[0], {
    slug: 'shams',
    excerpt: ['Бог се е захванал да довърши ', 'делото', ' ти.'],
    section: {
      id: 'shams-1',
      title: ['Правило 15: ', 'Божието', ' ', 'Дело', '']
    }
  })
  assert.deepEqual(answerQuery(index, 'медитация').matches[0], {
    slug: 'ogan',
    excerpt: ['В ', 'медитацията', ' има център, а стресът го губи.'],
    section: { id: 'ogan-1', title: ['Какво краде вниманието'] }
  })
  // Before the first heading there is no place to open the article at.
  assert.equal(
    answerQuery(index, 'вътрешен мир').matches[0]?.section,
    undefined
  )
})

void test('a long paragraph is cut around the word, at whole words', () => {
  const long = `${'дума '.repeat(60)}находка ${'край '.repeat(60)}`.trim()
  const { excerpt } = answerQuery(
    createSearchIndex([document('dalag', 'Дълъг', [['', long]])]),
    'находка'
  ).matches[0]!
  assert.match(excerpt![0]!, /^…дума/)
  assert.equal(excerpt![1], 'находка')
  assert.match(excerpt![2]!, /край…$/)
  assert.ok(excerpt!.join('').length < 260)
})

void test('a mistyped word is corrected, and the answer says so', () => {
  for (const [typed, corrected, slug] of [
    ['внемание', 'внимание', 'ogan'],
    ['vutreshen mir', 'вътрешен мир', 'mir']
  ] as const) {
    const answer = answerQuery(index, typed)
    assert.equal(answer.corrected, corrected)
    assert.equal(answer.matches[0]?.slug, slug)
  }
  assert.equal(answerQuery(index, 'медитация').corrected, undefined)
})

void test('without an article that has every word come the closest, and the answer says so', () => {
  const answer = answerQuery(index, 'медитация готварство')
  assert.equal(answer.partial, true)
  assert.deepEqual(
    answer.matches.map(({ slug }) => slug),
    ['ogan']
  )
  assert.equal(answerQuery(index, 'вътрешен мир').partial, undefined)
})

const id = (n: number) => `00000000-0000-0000-0000-00000000000${n}`
const title = (text: string) => ({ properties: { title: [[text]] } })
const block = (n: number, type: string, more: object = {}) => ({
  [id(n)]: { role: 'reader', value: { id: id(n), type, ...more } }
})

void test('an article is read in its order, without the names of its files', () => {
  const recordMap = {
    block: {
      ...block(1, 'page', {
        ...title('Статия'),
        content: [2, 3, 4, 6, 7].map(id)
      }),
      ...block(2, 'text', title('Въведение.')),
      ...block(3, 'sub_header', title('Първи раздел')),
      ...block(4, 'toggle', { ...title('Разгъни'), content: [id(5)] }),
      ...block(5, 'text', title('Вътре   в него.')),
      ...block(6, 'image', {
        properties: { title: [['ai-edited.png']], caption: [['Река']] }
      }),
      ...block(7, 'page', { ...title('Друга статия'), content: [id(8)] }),
      ...block(8, 'text', title('Чужд текст.'))
    }
  } as unknown as ExtendedRecordMap

  assert.deepEqual(articleSections(id(1).replaceAll('-', ''), recordMap), [
    { id: '', title: '', text: 'Въведение.' },
    {
      id: id(3).replaceAll('-', ''),
      title: 'Първи раздел',
      text: 'Разгъни\nВътре в него.\nРека'
    }
  ])
})
