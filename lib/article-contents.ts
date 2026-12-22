import { type ExtendedRecordMap, type PageBlock } from 'notion-types'
import { getPageTableOfContents, uuidToId } from 'notion-utils'

export interface ContentsRow {
  /** The heading's anchor on the page. */
  id: string
  text: string
  level: number
  /** Only a number, as most chapters of a book have: several of these share a line. */
  isNumber: boolean
}

/** The headings of an article, or none when they are too few to choose between. */
export function articleContents(
  block: PageBlock,
  recordMap: ExtendedRecordMap
): ContentsRow[] {
  const rows = getPageTableOfContents(block, recordMap)
    .map(({ id, text, indentLevel }) => ({
      id: uuidToId(id),
      text: text.trim(),
      level: indentLevel,
      isNumber: /^\d{1,3}\.?$/.test(text.trim())
    }))
    .filter(({ text }) => text)
  return rows.length < 3 ? [] : rows
}
