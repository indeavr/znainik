import type { Article } from './get-articles'
import {
  createSearchIndex,
  findDocuments,
  type SearchIndex
} from './search/search'

const indexes = new WeakMap<Article[], SearchIndex>()

function indexOf(articles: Article[]): SearchIndex {
  let index = indexes.get(articles)
  if (!index) {
    index = createSearchIndex(
      articles.map(({ slug, title, tags, description }) => ({
        slug,
        title,
        topics: tags,
        description
      }))
    )
    indexes.set(articles, index)
  }
  return index
}

/** At once, in what the page already has: titles, topics and summaries. */
export function searchArticles(articles: Article[], query: string): Article[] {
  if (!query.trim()) return articles
  const bySlug = new Map(articles.map((article) => [article.slug, article]))
  return findDocuments(indexOf(articles), query).map(
    ({ slug }) => bySlug.get(slug)!
  )
}
