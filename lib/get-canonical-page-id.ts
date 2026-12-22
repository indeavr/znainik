import { type ExtendedRecordMap } from 'notion-types'
import {
  getBlockTitle,
  getCanonicalPageId as getCanonicalPageIdImpl,
  getPageProperty,
  idToUuid,
  parsePageId
} from 'notion-utils'

import { addressFromTitle } from './address-from-title'
import { inversePageUrlOverrides } from './config'
import { getNotionBlockValue } from './get-notion-block-value'

export function getCanonicalPageId(
  pageId: string,
  recordMap: ExtendedRecordMap,
  { uuid = true }: { uuid?: boolean } = {}
): string | undefined {
  if (pageId == null || pageId === '' || !recordMap) {
    return undefined
  }
  const cleanPageId = parsePageId(String(pageId), { uuid: false })
  if (!cleanPageId) {
    return undefined
  }

  const override = inversePageUrlOverrides[cleanPageId]
  if (override) {
    return override
  }

  // Without a Slug, notion-utils drops all Cyrillic letters of the title and leaves „-a“.
  const page = getNotionBlockValue(recordMap.block[idToUuid(cleanPageId)])
  if (page?.type === 'page' && !getPageProperty('Slug', page, recordMap)) {
    const address = addressFromTitle(getBlockTitle(page, recordMap))
    if (address) {
      // Only rows of a database are looked up by name; other pages are opened by their id.
      return page.parent_table === 'collection' && !uuid
        ? address
        : `${address}-${cleanPageId}`
    }
  }
  return (
    getCanonicalPageIdImpl(String(pageId), recordMap, {
      uuid
    }) ?? undefined
  )
}
