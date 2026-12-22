import type { NotionAPI } from 'notion-client'
import type { Block, ExtendedRecordMap } from 'notion-types'
import {
  getBlockCollectionId,
  getPageContentBlockIds,
  parsePageId
} from 'notion-utils'
import pMap from 'p-map'

import { changeBlocks } from './change-blocks'
import {
  getNotionBlockValue,
  getNotionCollectionViewValue,
  getNotionEmojiValue
} from './get-notion-block-value'
import { withNotionRetry } from './notion-retry'

/**
 * Notion sometimes returns each record as `{ value: { value: actualRecord, role? } }`.
 * notion-utils 7.10+ adds `getBlockValue` and fixes traversal (issue #682); we still
 * flatten once so code that reads `recordMap.block[id].value` directly keeps working.
 */
export function normalizeNotionApiRecordMap(
  recordMap: ExtendedRecordMap
): void {
  const tables = [
    recordMap.block,
    recordMap.collection,
    recordMap.collection_view,
    recordMap.notion_user
  ] as const

  for (const table of tables) {
    if (!table) continue
    for (const id of Object.keys(table)) {
      const entry = table[id] as { value?: unknown } | undefined
      if (
        !entry?.value ||
        typeof entry.value !== 'object' ||
        entry.value === null
      ) {
        continue
      }
      const outer = entry.value as Record<string, unknown>
      if ('type' in outer || 'schema' in outer) {
        continue
      }
      const inner = outer.value
      if (
        inner &&
        typeof inner === 'object' &&
        ('type' in (inner as object) ||
          'schema' in (inner as object) ||
          'properties' in (inner as object))
      ) {
        entry.value = inner as typeof entry.value
      }
    }
  }
}

/** An icon that is one of the workspace's own emoji names it, not its picture. */
const CUSTOM_EMOJI = /^notion:\/\/custom_emoji\/[^/]+\/([\da-f-]+)$/i

/** The page with the address of the picture in each such icon. */
export function withEmojiPictures(
  recordMap: ExtendedRecordMap
): ExtendedRecordMap {
  const { custom_emoji: emoji } = recordMap as {
    custom_emoji?: Record<string, { value?: unknown }>
  }
  if (!emoji) return recordMap
  return changeBlocks(recordMap, (block) => {
    const id = CUSTOM_EMOJI.exec(block.format?.page_icon ?? '')?.[1]
    const url = id && getNotionEmojiValue(emoji[id])?.url
    return url
      ? ({ ...block, format: { ...block.format, page_icon: url } } as Block)
      : block
  })
}

/**
 * Fills missing `collection_query` entries (older notion-client before 7.10, or edge
 * cases). On notion-utils ≥7.10 this is usually a no-op because getPage already
 * populated queries.
 */
export async function hydrateNotionCollectionQueries(
  client: NotionAPI,
  recordMap: ExtendedRecordMap,
  pageId: string,
  options?: { collectionReducerLimit?: number; concurrency?: number }
): Promise<void> {
  const collectionReducerLimit = options?.collectionReducerLimit ?? 999
  const concurrency =
    options?.concurrency ??
    Number(process.env.NOTION_COLLECTION_CONCURRENCY ?? '2')

  recordMap.collection_query = recordMap.collection_query ?? {}
  const rootId = parsePageId(pageId) ?? pageId
  const contentBlockIds = getPageContentBlockIds(recordMap, rootId)

  const allCollectionInstances = contentBlockIds.flatMap((blockId) => {
    const block = getNotionBlockValue(recordMap.block[blockId])
    const collectionId =
      block &&
      (block.type === 'collection_view' ||
        block.type === 'collection_view_page') &&
      getBlockCollectionId(block, recordMap)
    if (collectionId) {
      const spaceId = block?.space_id
      return (
        block.view_ids?.map((collectionViewId) => ({
          collectionId,
          collectionViewId,
          spaceId
        })) ?? []
      )
    }
    return []
  })

  await pMap(
    allCollectionInstances,
    async ({ collectionId, collectionViewId, spaceId }) => {
      const existing =
        recordMap.collection_query[collectionId]?.[collectionViewId]
      // notion-client may leave `{}` or skip keys on errors; only skip when we
      // already have a non-empty query payload (avoids stale `{}` skipping refetch).
      if (
        existing != null &&
        typeof existing === 'object' &&
        Object.keys(existing as object).length > 0
      ) {
        return
      }
      const collectionView = getNotionCollectionViewValue(
        recordMap.collection_view[collectionViewId]
      )
      try {
        const collectionData = await withNotionRetry(() =>
          client.getCollectionData(
            collectionId,
            collectionViewId,
            collectionView,
            {
              limit: collectionReducerLimit,
              spaceId,
              ofetchOptions: { timeout: 10_000, retry: 0 }
            }
          )
        )
        recordMap.block = {
          ...recordMap.block,
          ...collectionData.recordMap.block
        }
        recordMap.collection = {
          ...recordMap.collection,
          ...collectionData.recordMap.collection
        }
        recordMap.collection_view = {
          ...recordMap.collection_view,
          ...collectionData.recordMap.collection_view
        }
        recordMap.notion_user = {
          ...recordMap.notion_user,
          ...collectionData.recordMap.notion_user
        }
        const reducerResults = collectionData.result?.reducerResults
        if (reducerResults !== undefined) {
          const cq = recordMap.collection_query as Record<
            string,
            Record<string, typeof reducerResults>
          >
          cq[collectionId] = {
            ...cq[collectionId],
            [collectionViewId]: reducerResults
          }
        }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        console.warn(
          'Notion collectionQuery (hydrate) error',
          {
            pageId,
            collectionId,
            collectionViewId
          },
          message
        )
      }
    },
    { concurrency }
  )

  normalizeNotionApiRecordMap(recordMap)
}
