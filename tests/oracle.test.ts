import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import test from 'node:test'

import { type ExtendedRecordMap } from 'notion-types'

import { ORACLE_CARDS } from '../lib/oracle/cards'
import { cardOfNotionPage } from '../lib/oracle/notion-card'
import {
  CARD_COUNT,
  cardNumber,
  cardOfSlug,
  cardPicture,
  drawNumber,
  type OracleCard,
  paintingPicture
} from '../lib/oracle/oracle'
import {
  boldParts,
  plainReading,
  readingBlocks
} from '../lib/oracle/reading-text'
import { answerWithCards } from '../lib/oracle/search-cards'
import { createSearchIndex } from '../lib/search/search'

const textsOf = (card: OracleCard) => [
  card.introduction,
  ...card.sections.map(({ text }) => text)
]

void test('every card is whole', () => {
  assert.deepEqual(
    ORACLE_CARDS.map(({ number }) => number),
    Array.from({ length: CARD_COUNT }, (_, index) => index + 1)
  )
  for (const card of ORACLE_CARDS) {
    const { number, name, title, tagline, picture, guidance, qualities } = card
    const words = [name, title, tagline, picture, guidance, ...qualities]
    assert.ok(words.every(Boolean), `card ${number}`)
    assert.equal(qualities.length, 3)
    assert.deepEqual(
      card.sections.map(({ id }) => id),
      ['obraz', 'uzryavane', 'sferi', 'stapka', 'promyana']
    )
    assert.ok(textsOf(card).every(Boolean), `card ${number}`)
  }
})

void test('every card has its pictures', () => {
  const pictures = [
    cardPicture('back'),
    ...ORACLE_CARDS.flatMap(({ number, paintings }) => {
      assert.equal(new Set(paintings.map(({ id }) => id)).size, 3)
      return [
        cardPicture(number),
        ...paintings.map((painting) => {
          assert.ok(painting.reflection && painting.title && painting.width)
          return paintingPicture(painting.id)
        })
      ]
    })
  ]
  for (const picture of pictures) {
    assert.ok(existsSync(`public${picture}`), picture)
  }
})

void test('a reading does not speak of a questionnaire that was not filled in', () => {
  for (const card of ORACLE_CARDS) {
    assert.doesNotMatch(
      textsOf(card).join('\n'),
      /въпросник|твоите три сфери|твоят резултат/i,
      `card ${card.number}`
    )
  }
})

void test('light Markdown becomes blocks, and none of its marks is left', () => {
  const text =
    'Първи **важен** ред.\n\n### Заглавие\n\n> **Посока.**\n\n- едно\n- две\n\n1. стъпка\n2. стъпка'
  assert.deepEqual(readingBlocks(text), [
    { kind: 'paragraph', text: 'Първи **важен** ред.' },
    { kind: 'heading', text: 'Заглавие' },
    { kind: 'quote', text: '**Посока.**' },
    { kind: 'list', items: ['едно', 'две'] },
    { kind: 'steps', items: ['стъпка', 'стъпка'] }
  ])
  assert.deepEqual(boldParts('Първи **важен** ред.'), [
    'Първи ',
    'важен',
    ' ред.'
  ])
  for (const card of ORACLE_CARDS) {
    for (const reading of textsOf(card)) {
      assert.equal(reading.split('**').length % 2, 1, `card ${card.number}`)
      assert.doesNotMatch(
        plainReading(reading),
        /[*_#>[\]]|^- |^\d+\. /m,
        `card ${card.number}`
      )
    }
  }
})

void test('only the 64 cards have an address', () => {
  assert.equal(cardNumber('7'), 7)
  assert.equal(cardNumber('64'), 64)
  for (const address of ['', '0', '07', '65', '7.5', '-7', '1e1', 'back']) {
    assert.equal(cardNumber(address), undefined, address)
  }
  assert.equal(cardOfSlug('oracle/22'), 22)
  assert.equal(cardOfSlug('oracle'), 'back')
})

void test('a drawn card is one of the 64, and never the open one', (t) => {
  const drawn = (random: number, open?: number) => {
    t.mock.method(Math, 'random', () => random)
    return drawNumber(open)
  }
  const last = 1 - Number.EPSILON
  assert.deepEqual([drawn(0), drawn(last)], [1, 64])
  assert.deepEqual([drawn(0, 1), drawn(last, 64)], [2, 63])
  assert.deepEqual([drawn(0, 64), drawn(last, 1)], [1, 64])
})

const articles = createSearchIndex([
  {
    slug: 'mir',
    title: 'Вътрешен мир',
    topics: [],
    description: '',
    sections: [{ id: '', title: '', text: 'Градина с магнити и тишина.' }]
  }
])
const cardsFor = (query: string) =>
  answerWithCards(articles, query).cards?.map(({ slug }) => slug)

void test('a card is found by its name, by its number and by its text', () => {
  assert.equal(cardsFor('бялата магнолия')?.[0], 'oracle/22')
  assert.equal(cardsFor('карта 22')?.[0], 'oracle/22')
  assert.equal(cardsFor('оракул')?.[0], 'oracle')

  const [match] = answerWithCards(articles, 'бялата магнолия').cards ?? []
  assert.equal(match?.title, 'Бялата магнолия')
  assert.match(match?.description ?? '', /^Достойнство в начина на изразяване/)
})

void test('the cards join the articles and do not crowd them out', () => {
  const answer = answerWithCards(articles, 'тишина')
  assert.deepEqual(
    answer.matches.map(({ slug }) => slug),
    ['mir']
  )
  assert.equal(answer.cards?.length, 6)
})

void test('a word that only the cards have is not taken for a mistyped one', () => {
  const answer = answerWithCards(articles, 'магнолия')
  assert.equal(answer.corrected, undefined)
  assert.equal(answer.cards?.[0]?.slug, 'oracle/22')
})

const notionPage = (id: string, parent_id: string, title: string) => ({
  [id]: { value: { id, parent_id, properties: { title: [[title]] } } }
})

void test('a process in Notion opens as its card', () => {
  const processes = '19dd629f-9cd2-80ee-8020-000ba223b8e4'
  const recordMap = {
    block: {
      ...notionPage('named', processes, '⚡14✺ Име'),
      ...notionPage('inside', 'column', 'Още за нея'),
      ...notionPage('column', 'named', ''),
      ...notionPage('unnumbered', processes, 'Без число'),
      ...notionPage('article', 'articles', '14 мисли')
    }
  } as unknown as ExtendedRecordMap
  const open = (id: string) => cardOfNotionPage(recordMap, id)

  assert.equal(open('named'), '/oracle/14')
  assert.equal(open('inside'), '/oracle/14')
  assert.equal(open('unnumbered'), '/oracle')
  assert.equal(open('article'), undefined)
  assert.equal(open('missing'), undefined)
})
