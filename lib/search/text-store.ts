import { type ExtendedRecordMap } from 'notion-types'
import { uuidToId } from 'notion-utils'

import { isEngagementPersisted, sql } from '../engagement-db'
import { type Article } from '../get-articles'
import { getNotionBlockValue } from '../get-notion-block-value'
import { articleSections } from './article-text'
import {
  createSearchIndex,
  type SearchDocument,
  type SearchIndex
} from './search'

/** Raise it when `articleSections` reads an article differently, so that all are read again. */
const VERSION = 1
/** How long a search may miss what was just published. */
const FRESH_MS = 5 * 60_000
/** An article is shown even when its text cannot be kept in time. */
const PATIENCE_MS = 3000
/** After a failure the next pages do not wait for the database either. */
const PAUSE_MS = 60_000

/** Without a database (local work) the texts live as long as the process. */
const shared = globalThis as typeof globalThis & {
  znArticleTexts?: Map<string, SearchDocument>
}
const memory = (shared.znArticleTexts ??= new Map())

let schemaReady: Promise<unknown> | null = null

async function ensureSchema() {
  // The pages of a build are made side by side, and only one of them can create the table.
  // If it is really missing, the next query says so.
  schemaReady ??= sql`
    CREATE TABLE IF NOT EXISTS zn_article_texts (
      page_id TEXT PRIMARY KEY,
      revision TEXT NOT NULL,
      document JSONB NOT NULL
    )
  `.catch(() => {
    schemaReady = null
  })
  await schemaReady
}

async function keep(article: Article, recordMap: ExtendedRecordMap) {
  const { pageId, slug, title, tags, description } = article
  const page = getNotionBlockValue(recordMap.block[pageId])
  if (!page) return
  const document = (): SearchDocument => ({
    slug,
    title,
    topics: tags,
    description,
    sections: articleSections(pageId, recordMap)
  })
  if (!isEngagementPersisted) {
    memory.set(pageId, document())
    return
  }

  await ensureSchema()
  // A page is made anew far more often than it is edited.
  const revision = `${VERSION}:${page.last_edited_time}:${slug}`
  const { rows } = await sql<{ revision: string }>`
    SELECT revision FROM zn_article_texts WHERE page_id = ${pageId}
  `
  if (rows[0]?.revision === revision) return
  await sql`
    INSERT INTO zn_article_texts (page_id, revision, document)
    VALUES (${pageId}, ${revision}, ${JSON.stringify(document())}::jsonb)
    ON CONFLICT (page_id) DO UPDATE
    SET revision = EXCLUDED.revision, document = EXCLUDED.document
  `
}

async function forgetOthers(articles: Article[]) {
  const ids = articles.map(({ pageId }) => pageId)
  if (!isEngagementPersisted) {
    for (const id of memory.keys()) if (!ids.includes(id)) memory.delete(id)
    return
  }
  await ensureSchema()
  await sql`
    DELETE FROM zn_article_texts
    WHERE page_id NOT IN (
      SELECT jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb)
    )
  `
}

let pausedUntil = 0

/** Search is never a reason for a page not to be made. */
async function quietly(work: () => Promise<void>) {
  if (Date.now() < pausedUntil) return
  let timer: NodeJS.Timeout | undefined
  try {
    await Promise.race([
      work(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('too slow')), PATIENCE_MS)
      })
    ])
  } catch (err) {
    pausedUntil = Date.now() + PAUSE_MS
    console.warn('search texts:', err instanceof Error ? err.message : err)
  } finally {
    clearTimeout(timer)
  }
}

/** Remembers what a published article says, for searching in it. Called when its page is made. */
export async function keepArticleText(
  articles: Article[],
  pageId: string | undefined,
  recordMap: ExtendedRecordMap | undefined
) {
  if (!pageId || !recordMap) return
  const article = articles.find(
    (item) => uuidToId(item.pageId) === uuidToId(pageId)
  )
  if (article) await quietly(() => keep(article, recordMap))
}

/** An article that is no longer published is no longer found either. */
export async function forgetOtherTexts(articles: Article[]) {
  await quietly(() => forgetOthers(articles))
}

let current: { index: SearchIndex; expires: number } | undefined
let loading: Promise<SearchIndex> | undefined

async function loadIndex(): Promise<SearchIndex> {
  if (!isEngagementPersisted) return createSearchIndex([...memory.values()])
  await ensureSchema()
  const { rows } = await sql<{ document: SearchDocument }>`
    SELECT document FROM zn_article_texts
  `
  return createSearchIndex(rows.map(({ document }) => document))
}

/** The full texts, ready to be searched. */
export async function textIndex(): Promise<SearchIndex> {
  if (current && current.expires > Date.now()) return current.index
  loading ??= loadIndex()
  try {
    const index = await loading
    current = {
      index,
      expires: Date.now() + (isEngagementPersisted ? FRESH_MS : 0)
    }
    return index
  } finally {
    loading = undefined
  }
}
