import type { Block, ExtendedRecordMap } from 'notion-types'

import { getNotionBlockValue } from './get-notion-block-value'

/** Puts a changed block back inside the same `{ value }` wrappers its entry had. */
function rewrap(entry: unknown, block: Block): unknown {
  if (entry && typeof entry === 'object' && 'value' in entry) {
    const node = entry as { value?: unknown }
    if (node.value && typeof node.value === 'object') {
      return { ...node, value: rewrap(node.value, block) }
    }
  }
  return block
}

/**
 * A Notion paragraph that holds nothing but spaces is drawn like an empty line (a
 * short pause) instead of a full line of nothing. Only the spaces go, so the
 * renderer falls back to its empty-line block; no visible text changes. Returns the
 * same record map when no paragraph needs it.
 */
export function blankSpaceOnlyParagraphs(
  recordMap: ExtendedRecordMap
): ExtendedRecordMap {
  let blocks: Record<string, unknown> | undefined
  for (const [id, entry] of Object.entries(recordMap.block ?? {})) {
    const block = getNotionBlockValue(entry)
    if (block?.type !== 'text' || block.content?.length) continue
    const title = block.properties?.title as unknown[][] | undefined
    if (!title?.length) continue
    const text = title
      .map((part) => (typeof part[0] === 'string' ? part[0] : ''))
      .join('')
    if (text.trim()) continue
    blocks ??= { ...recordMap.block }
    blocks[id] = rewrap(entry, { ...block, properties: undefined })
  }
  return blocks
    ? ({ ...recordMap, block: blocks } as ExtendedRecordMap)
    : recordMap
}
