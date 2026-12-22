import type { Article } from './get-articles'

let cached: { articles: Article[]; expires: number } | undefined
let pending: Promise<Article[]> | undefined

async function readFeed(address: string): Promise<Article[]> {
  const response = await fetch(address, {
    signal: AbortSignal.timeout(15_000)
  })
  if (!response.ok) throw new Error('Article feed unavailable')
  const data = (await response.json()) as { articles?: Article[] }
  if (!Array.isArray(data.articles)) throw new Error('Invalid article feed')
  return data.articles
}

/** Search and related posts share requests, but neither caches failures. */
export async function fetchArticleFeed(): Promise<Article[]> {
  if (cached && cached.expires > Date.now()) return cached.articles
  if (pending) return pending

  pending = (async () => {
    const articles = await readFeed('/api/articles')
    cached = { articles, expires: Date.now() + 30_000 }
    return articles
  })()
  try {
    return await pending
  } finally {
    pending = undefined
  }
}

/** Read from Notion while you wait, so an article published a moment ago is here as well. */
export function fetchFreshArticles(): Promise<Article[]> {
  return readFeed('/api/articles?fresh=1')
}
