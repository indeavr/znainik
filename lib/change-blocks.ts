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
 * The same page with some of its blocks changed. `change` gives back the block itself when there
 * is nothing to do, and so does this for the whole record map.
 */
export function changeBlocks(
  recordMap: ExtendedRecordMap,
  change: (block: Block) => Block
): ExtendedRecordMap {
  let blocks: Record<string, unknown> | undefined
  for (const [id, entry] of Object.entries(recordMap.block ?? {})) {
    const block = getNotionBlockValue(entry)
    const changed = block && change(block)
    if (!changed || changed === block) continue
    blocks ??= { ...recordMap.block }
    blocks[id] = rewrap(entry, changed)
  }
  return blocks
    ? ({ ...recordMap, block: blocks } as ExtendedRecordMap)
    : recordMap
}
