import type { Decoration, ExtendedRecordMap, PageBlock } from 'notion-types'
import { getPageTableOfContents, idToUuid, uuidToId } from 'notion-utils'

import { changeBlocks } from './change-blocks'
import { type Article } from './get-articles'
import { blockText, getNotionBlockValue } from './get-notion-block-value'

/**
 * A sentence in Notion can name any page or heading. Here the name is a link only when it leads
 * somewhere: to a published article, to a page inside this one, or to a heading of this article.
 * The rest stay as words, and become links on their own once they are published.
 */
export function settleMentions(
  recordMap: ExtendedRecordMap,
  pageId: string,
  articles: Pick<Article, 'pageId'>[]
): ExtendedRecordMap {
  const page = getNotionBlockValue(recordMap.block[idToUuid(uuidToId(pageId))])
  if (!page) return recordMap
  const published = new Set(articles.map((article) => uuidToId(article.pageId)))
  const headings = getPageTableOfContents(page as PageBlock, recordMap)

  const settle = (part: Decoration): Decoration => {
    const [, marks] = part
    const id = marks?.find(([kind]) => kind === 'p')?.[1] as string | undefined
    const named = id ? getNotionBlockValue(recordMap.block[id]) : undefined
    if (!marks || !named || published.has(uuidToId(named.id))) return part

    const isPage = ['page', 'collection_view_page'].includes(named.type)
    if (isPage && named.parent_table !== 'collection') return part

    const name = blockText(named)
    const others = marks.filter(([kind]) => kind !== 'p')
    // Copied articles keep naming the headings of the old copy.
    const heading = isPage
      ? undefined
      : headings.find(({ text }) => text.trim() === name)
    return heading
      ? [
          name,
          [...others, ['a', `/${uuidToId(page.id)}#${uuidToId(heading.id)}`]]
        ]
      : [name, others]
  }

  return changeBlocks(recordMap, (block) => {
    const title = block.properties?.title as Decoration[] | undefined
    if (!title) return block
    const settled = title.map(settle)
    return settled.every((part, index) => part === title[index])
      ? block
      : { ...block, properties: { ...block.properties, title: settled } }
  })
}
