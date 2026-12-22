import assert from 'node:assert/strict'
import test from 'node:test'

import { type ExtendedRecordMap } from 'notion-types'

import { type Article } from '../lib/get-articles'
import { answerQuery } from '../lib/search/search'
import {
  forgetOtherTexts,
  keepArticleText,
  textIndex
} from '../lib/search/text-store'

const id = (n: number) => `10000000-0000-0000-0000-00000000000${n}`

const article = (n: number, slug: string) =>
  ({
    pageId: id(n),
    slug,
    title: slug,
    tags: [],
    description: ''
  }) as Partial<Article> as Article

const saying = (n: number, text: string) =>
  ({
    block: {
      [id(n)]: {
        role: 'reader',
        value: { id: id(n), type: 'page', content: [id(n + 5)] }
      },
      [id(n + 5)]: {
        role: 'reader',
        value: {
          id: id(n + 5),
          type: 'text',
          properties: { title: [[text]] }
        }
      }
    }
  }) as unknown as ExtendedRecordMap

const found = async (query: string) =>
  answerQuery(await textIndex(), query).matches.map(({ slug }) => slug)

void test('only published articles are searched, and only by their newest text', async () => {
  const articles = [article(1, 'parva'), article(2, 'vtora')]
  await keepArticleText(articles, id(1), saying(1, 'Река от светлина.'))
  await keepArticleText(
    articles,
    // The page knows its id without the dashes.
    id(2).replaceAll('-', ''),
    saying(2, 'Гора и светлина.')
  )
  await keepArticleText(articles, id(3), saying(3, 'Чернова за светлина.'))
  assert.deepEqual(await found('светлина'), ['parva', 'vtora'])

  await keepArticleText(articles, id(2), saying(2, 'Гора и тишина.'))
  assert.deepEqual(await found('светлина'), ['parva'])
  assert.deepEqual(await found('тишина'), ['vtora'])

  await forgetOtherTexts([article(2, 'vtora')])
  assert.deepEqual(await found('светлина'), [])
  assert.deepEqual(await found('гора'), ['vtora'])
})
