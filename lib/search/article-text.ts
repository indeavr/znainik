import { type Block, type ExtendedRecordMap } from 'notion-types'
import { getTextContent, idToUuid, uuidToId } from 'notion-utils'

import { getNotionBlockValue } from '../get-notion-block-value'
import { type ArticleSection } from './search'

const HEADINGS = new Set(['header', 'sub_header', 'sub_sub_header'])
const TEXTS = new Set([
  'text',
  'bulleted_list',
  'numbered_list',
  'to_do',
  'toggle',
  'quote',
  'callout'
])
/** Other pages and databases have texts of their own. */
const ELSEWHERE = new Set(['page', 'collection_view', 'collection_view_page'])

const oneLine = (text: string) => text.replaceAll(/\s+/g, ' ').trim()

/** What a reader reads in an article, in its order, under the headings it is divided by. */
export function articleSections(
  pageId: string,
  recordMap: ExtendedRecordMap
): ArticleSection[] {
  const sections: ArticleSection[] = [{ id: '', title: '', text: '' }]
  const visited = new Set<string>()

  const add = (text: string) => {
    const line = oneLine(text)
    if (!line) return
    const section = sections.at(-1)!
    section.text += section.text ? `\n${line}` : line
  }

  const read = (block: Block | undefined) => {
    for (const id of block?.content ?? []) {
      if (visited.has(id)) continue
      visited.add(id)
      const child = getNotionBlockValue(recordMap.block[id])
      if (!child || ELSEWHERE.has(child.type)) continue

      const text = getTextContent(child.properties?.title)
      if (HEADINGS.has(child.type) && oneLine(text)) {
        sections.push({ id: uuidToId(id), title: oneLine(text), text: '' })
      } else if (child.type === 'table_row') {
        const cells = Object.values(child.properties ?? {}) as Parameters<
          typeof getTextContent
        >[0][]
        add(cells.map((cell) => getTextContent(cell)).join(' · '))
      } else if (TEXTS.has(child.type)) {
        add(text)
      } else {
        // The title of a picture is only the name of its file.
        add(getTextContent(child.properties?.caption))
      }

      if (child.type === 'transclusion_reference') {
        const source = child.format?.transclusion_reference_pointer?.id
        if (source) read(getNotionBlockValue(recordMap.block[source]))
      } else {
        read(child)
      }
    }
  }
  read(getNotionBlockValue(recordMap.block[idToUuid(uuidToId(pageId))]))
  return sections.filter(({ title, text }) => title || text)
}
