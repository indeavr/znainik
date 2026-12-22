import type { Decoration, ExtendedRecordMap } from 'notion-types'
import { NotionAPI } from 'notion-client'
import {
  getBlockCollectionId,
  getPageContentBlockIds,
  uuidToId
} from 'notion-utils'
import pMap from 'p-map'

import {
  getNotionBlockValue,
  getNotionCollectionViewValue
} from './get-notion-block-value'
import { normalizeNotionApiRecordMap } from './notion-record-map'

let nextBuildRequestAt = 0

/**
 * `www.notion.so/api/v3` answers 403/530 to server-side clients.
 * notion-client 8 defaults to `app.notion.com`. A custom base URL
 * (for example a public `*.notion.site` proxy) is still honored.
 */
export function resolveNotionApiBaseUrl(): string {
  const configured = process.env.NOTION_API_BASE_URL?.trim().replace(/\/+$/, '')
  if (!configured || configured === 'https://www.notion.so/api/v3') {
    return 'https://app.notion.com/api/v3'
  }
  return configured
}

/**
 * The pages and headings that the sentences of a page name. notion-utils finds only those at the
 * start of a line, and the renderer leaves a hole in the sentence for each of the others.
 */
function mentionedBlockIds(recordMap: ExtendedRecordMap): string[] {
  return getPageContentBlockIds(recordMap).flatMap((id) => {
    const block = getNotionBlockValue(recordMap.block[id])
    const title = (block?.properties?.title ?? []) as Decoration[]
    return title.flatMap(([, marks]) =>
      (marks ?? []).flatMap(([kind, named]) =>
        kind === 'p' && typeof named === 'string' ? [named] : []
      )
    )
  })
}

/** Notion shows nothing to everyone under this id: there is no such page, or it is private. */
export class NotionPageNotFound extends Error {}

type GetPageOptions = NonNullable<Parameters<NotionAPI['getPage']>[1]> & {
  /** Query only the first N views of each database. Listings need one view, not every duplicate. */
  maxViewsPerCollection?: number
}

/**
 * notion-client's getPage runs getPageContentBlockIds before any consumer can
 * normalize Notion's occasional double-wrapped `{ value: { value: block } }`
 * nodes. Traversal then misses `content` and never loads collection views.
 * We normalize as soon as the record map exists (and after each block merge).
 */
export class ZnainikNotionAPI extends NotionAPI {
  override async fetch<T>(
    params: Parameters<NotionAPI['fetch']>[0]
  ): Promise<T> {
    // Serial page generation still bursts through nested blocks, views and episodes.
    // Pace build requests across all these readers without slowing live page loads.
    if (process.env.NEXT_PHASE === 'phase-production-build') {
      const now = Date.now()
      const wait = Math.max(0, nextBuildRequestAt - now)
      nextBuildRequestAt = Math.max(now, nextBuildRequestAt) + 500
      if (wait) await new Promise((resolve) => setTimeout(resolve, wait))
    }
    return super.fetch<T>(params)
  }

  override async getPage(
    pageId: string,
    options?: GetPageOptions
  ): Promise<ExtendedRecordMap> {
    const {
      concurrency = 3,
      fetchMissingBlocks = true,
      fetchCollections = true,
      signFileUrls = true,
      chunkLimit = 100,
      chunkNumber = 0,
      throwOnCollectionErrors = false,
      collectionReducerLimit = 999,
      fetchRelationPages = false,
      maxViewsPerCollection,
      ofetchOptions
    } = options ?? {}

    const page = await this.getPageRaw(pageId, {
      chunkLimit,
      chunkNumber,
      ofetchOptions
    }).catch((err: any) => {
      // Notion answers 400 to an id that it could never have given out.
      throw err.statusCode === 400 ? new NotionPageNotFound(err.message) : err
    })
    const recordMap = page?.recordMap as ExtendedRecordMap | undefined
    if (!recordMap?.block) {
      throw new NotionPageNotFound(
        `Notion page not found "${uuidToId(pageId)}"`
      )
    }

    normalizeNotionApiRecordMap(recordMap)

    recordMap.collection = recordMap.collection ?? {}
    recordMap.collection_view = recordMap.collection_view ?? {}
    recordMap.notion_user = recordMap.notion_user ?? {}
    recordMap.collection_query = {}
    recordMap.signed_urls = {}

    if (fetchMissingBlocks) {
      const attempted = new Set<string>()
      while (true) {
        const pendingBlockIds = [
          ...new Set([
            ...getPageContentBlockIds(recordMap),
            ...mentionedBlockIds(recordMap)
          ])
        ].filter((id) => !recordMap.block[id] && !attempted.has(id))
        if (!pendingBlockIds.length) {
          break
        }
        for (const id of pendingBlockIds) attempted.add(id)
        const newBlocks = await this.getBlocks(
          pendingBlockIds,
          ofetchOptions
        ).then((res) => res.recordMap.block)
        recordMap.block = { ...recordMap.block, ...newBlocks }
        normalizeNotionApiRecordMap(recordMap)
      }
    }

    const contentBlockIds = getPageContentBlockIds(recordMap)
    if (fetchCollections) {
      const allCollectionInstances = contentBlockIds.flatMap((blockId) => {
        const block = getNotionBlockValue(recordMap.block[blockId])
        const collectionId =
          block &&
          (block.type === 'collection_view' ||
            block.type === 'collection_view_page') &&
          getBlockCollectionId(block, recordMap)
        if (collectionId) {
          const spaceId = block?.space_id
          const viewIds =
            maxViewsPerCollection == null
              ? block.view_ids
              : block.view_ids?.slice(0, maxViewsPerCollection)
          return (
            viewIds?.map((collectionViewId) => ({
              collectionId,
              collectionViewId,
              spaceId
            })) ?? []
          )
        }
        return []
      })
      const seenViews = new Map<string, Set<string>>()
      const collectionInstances = allCollectionInstances.filter(
        ({ collectionId, collectionViewId }) => {
          const views = seenViews.get(collectionId) ?? new Set<string>()
          if (views.has(collectionViewId)) return false
          if (
            maxViewsPerCollection != null &&
            views.size >= maxViewsPerCollection
          )
            return false
          views.add(collectionViewId)
          seenViews.set(collectionId, views)
          return true
        }
      )
      await pMap(
        collectionInstances,
        async (collectionInstance) => {
          const { collectionId, collectionViewId, spaceId } = collectionInstance
          const collectionView = getNotionCollectionViewValue(
            recordMap.collection_view[collectionViewId]
          )
          try {
            const collectionData = await this.getCollectionData(
              collectionId,
              collectionViewId,
              collectionView,
              {
                limit: collectionReducerLimit,
                spaceId,
                ofetchOptions
              }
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
            const cq = recordMap.collection_query as Record<
              string,
              Record<string, unknown>
            >
            cq[collectionId] = {
              ...cq[collectionId],
              [collectionViewId]: collectionData.result?.reducerResults
            }
            normalizeNotionApiRecordMap(recordMap)
          } catch (err: unknown) {
            const message = err instanceof Error ? err.message : String(err)
            console.warn(
              'NotionAPI collectionQuery error',
              { pageId, collectionId, collectionViewId },
              message
            )
            if (throwOnCollectionErrors) {
              throw err
            }
            console.error(err)
          }
        },
        { concurrency }
      )
    }

    if (signFileUrls) {
      await this.addSignedUrls({ recordMap, contentBlockIds, ofetchOptions })
    }
    if (fetchRelationPages) {
      const newBlocks = await this.fetchRelationPages(recordMap, ofetchOptions)
      recordMap.block = { ...recordMap.block, ...newBlocks }
      normalizeNotionApiRecordMap(recordMap)
    }

    return recordMap
  }
}

export const notion = new ZnainikNotionAPI({
  apiBaseUrl: resolveNotionApiBaseUrl(),
  ofetchOptions: { timeout: 10_000, retry: 0 }
})
