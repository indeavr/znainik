import { type ExtendedRecordMap } from 'notion-types'

import { blockText, getNotionBlockValue } from '../get-notion-block-value'
import { cardNumber, cardPath } from './oracle'

/** „Процесите“ in Notion: one page for each card. */
const PROCESSES = '19dd629f-9cd2-80ee-8020-000ba223b8e4'

/** The card that a page of „Процесите“, or a page inside it, stands for here. */
export function cardOfNotionPage(
  { block }: ExtendedRecordMap,
  pageId: string
): string | undefined {
  let page = getNotionBlockValue(block[pageId])
  while (page && page.parent_id !== PROCESSES) {
    page = getNotionBlockValue(block[page.parent_id])
  }
  if (!page) return
  // The one number in a title is the card's: „⚡54✺ …“.
  const number = cardNumber(/\d+/.exec(blockText(page))?.[0] ?? '')
  return number ? cardPath(number) : '/oracle'
}
