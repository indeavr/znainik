import * as React from 'react'

import type { Article } from '../get-articles'
import { searchArticles } from '../article-search'
import { type SearchAnswer, type SearchMatch } from './search'

/** Long enough not to ask at every letter. */
const PAUSE_MS = 250

export interface ArticleResult {
  article: Article
  /** Set when it was found by its text: where, and in what words. */
  match?: SearchMatch
}

export interface ArticleSearch {
  results: ArticleResult[]
  /** The texts are still being searched, so more may come. */
  isSearching: boolean
  /** The texts could not be searched, only the titles, topics and summaries. */
  isIncomplete?: boolean
  corrected?: string
  partial?: boolean
}

interface Answer {
  query: string
  found: SearchAnswer
  failed?: boolean
}

const NOTHING: SearchAnswer = { matches: [] }

/** What to search for in what was typed: one letter is not a question yet. */
export function askedFor(typed: string): string {
  const query = typed.replaceAll(/\s+/g, ' ').trim().slice(0, 100)
  return query.length > 1 ? query : ''
}

/**
 * Finds articles at once by title, topic and summary, and a moment later by their whole text.
 * What was found first keeps its place, so nothing moves under the reader's finger.
 */
export function useArticleSearch(
  articles: Article[],
  query: string
): ArticleSearch {
  const [answer, setAnswer] = React.useState<Answer | null>(null)

  React.useEffect(() => {
    if (!query) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(query.toLowerCase())}`, {
        signal: controller.signal
      })
        .then(async (response) => {
          if (!response.ok) throw new Error('search is unavailable')
          return (await response.json()) as SearchAnswer
        })
        .then((found) => setAnswer({ query, found }))
        // Without the texts there is still what the page itself knows.
        .catch(() => {
          if (!controller.signal.aborted) {
            setAnswer({ query, found: NOTHING, failed: true })
          }
        })
    }, PAUSE_MS)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  return React.useMemo(() => {
    const near = searchArticles(articles, query)
    if (!query) {
      return {
        results: near.map((article) => ({ article })),
        isSearching: false
      }
    }
    const isAnswered = answer?.query === query
    // While a word is being typed the last answer stays: better than a list that blinks.
    const isSameWord =
      answer &&
      (query.startsWith(answer.query) || answer.query.startsWith(query))
    const { matches, corrected, partial } = isSameWord ? answer.found : NOTHING
    const known = new Set(near.map(({ slug }) => slug))
    const bySlug = new Map(articles.map((article) => [article.slug, article]))
    const inTexts = matches.flatMap((match): ArticleResult[] => {
      const article = known.has(match.slug) ? undefined : bySlug.get(match.slug)
      return article ? [{ article, match }] : []
    })
    return {
      results: [...near.map((article) => ({ article })), ...inTexts],
      isSearching: !isAnswered,
      isIncomplete: isAnswered && answer.failed,
      ...(isAnswered && !near.length && { corrected, partial })
    }
  }, [articles, query, answer])
}
