import type { ExtendedRecordMap } from 'notion-types'
import { idToUuid, uuidToId } from 'notion-utils'

import { changeBlocks } from './change-blocks'
import { blockText, getNotionBlockValue } from './get-notion-block-value'

const HEADINGS = new Set(['header', 'sub_header', 'sub_sub_header', 'header_4'])

/**
 * Most pictures in the articles have no words of their own, and screen readers and picture search
 * got „notion image“ for each. They are named after the part of the article they stand in.
 */
export function namePictures(
  recordMap: ExtendedRecordMap,
  pageId: string
): ExtendedRecordMap {
  const page = getNotionBlockValue(recordMap.block[idToUuid(uuidToId(pageId))])
  if (!page) return recordMap

  const places = new Map<string, string>()
  let place = blockText(page)
  const visit = (ids: string[] = []) => {
    for (const id of ids) {
      const block = getNotionBlockValue(recordMap.block[id])
      if (!block || block.type === 'page' || places.has(id)) continue
      if (HEADINGS.has(block.type)) place = blockText(block) || place
      places.set(id, place)
      visit(block.content)
    }
  }
  visit(page.content)

  return changeBlocks(recordMap, (block) => {
    const { alt_text: alt, caption } = block.properties ?? {}
    const about = places.get(block.id)
    return block.type !== 'image' || !about || alt || caption
      ? block
      : {
          ...block,
          properties: {
            ...block.properties,
            alt_text: [[`Илюстрация към „${about}“`]]
          }
        }
  })
}
