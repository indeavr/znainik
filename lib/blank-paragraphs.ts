import type { ExtendedRecordMap } from 'notion-types'

import { changeBlocks } from './change-blocks'

/**
 * A Notion paragraph that holds nothing but spaces is drawn like an empty line (a
 * short pause) instead of a full line of nothing. Only the spaces go, so the
 * renderer falls back to its empty-line block; no visible text changes.
 */
export function blankSpaceOnlyParagraphs(
  recordMap: ExtendedRecordMap
): ExtendedRecordMap {
  return changeBlocks(recordMap, (block) => {
    const title = block.properties?.title as unknown[][] | undefined
    if (block.type !== 'text' || block.content?.length || !title?.length) {
      return block
    }
    const text = title
      .map((part) => (typeof part[0] === 'string' ? part[0] : ''))
      .join('')
    return text.trim() ? block : { ...block, properties: undefined }
  })
}
