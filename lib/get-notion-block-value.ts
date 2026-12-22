import type { Block, Collection, CollectionView, User } from 'notion-types'
import { getTextContent } from 'notion-utils'

function unwrapNotionMapNode<T extends { id: string }>(
  node: { value?: unknown } | T | undefined | null
): T | undefined {
  if (node == null || typeof node !== 'object') {
    return undefined
  }
  const o = node as Record<string, unknown>
  if ('value' in o && o.value != null && typeof o.value === 'object') {
    return unwrapNotionMapNode<T>(o.value as { value?: unknown } | T)
  }
  if ('id' in o && o.id) {
    return node as T
  }
  return undefined
}

/**
 * Unwraps Notion block map entries until we reach a block with `id`.
 * Matches notion-utils `getBlockValue` (API wrapper shape).
 */
export function getNotionBlockValue(
  node: { value?: unknown } | Block | undefined | null
): Block | undefined {
  return unwrapNotionMapNode<Block>(node)
}

/** The words of a block, in one line. */
export function blockText(block: Block): string {
  return getTextContent(block.properties?.title).replaceAll(/\s+/g, ' ').trim()
}

/** Same unboxing for `notion_user` map entries (nested `{ value: User }`). */
export function getNotionUserValue(
  node: { value?: unknown } | User | undefined | null
): User | undefined {
  return unwrapNotionMapNode<User>(node)
}

/** Unwraps `collection` map entries. */
export function getNotionCollectionValue(
  node: { value?: unknown } | Collection | undefined | null
): Collection | undefined {
  return unwrapNotionMapNode<Collection>(node)
}

/** Unwraps `collection_view` map entries. */
export function getNotionCollectionViewValue(
  node: { value?: unknown } | CollectionView | undefined | null
): CollectionView | undefined {
  return unwrapNotionMapNode<CollectionView>(node)
}

/** Unwraps `custom_emoji` map entries: the workspace's own emoji. */
export function getNotionEmojiValue(
  node: { value?: unknown } | undefined
): { id: string; url?: string } | undefined {
  return unwrapNotionMapNode<{ id: string; url?: string }>(node)
}
