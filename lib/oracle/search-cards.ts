import {
  answerQuery,
  createSearchIndex,
  type SearchAnswer,
  type SearchIndex
} from '../search/search'
import { ORACLE_DOCUMENTS } from './cards'

/** The readings speak of everything, so only the best of them stand beside the articles. */
const MOST_CARDS = 6

const documents = new Map(ORACLE_DOCUMENTS.map((card) => [card.slug, card]))
let cardIndex: SearchIndex | undefined

function findCards(query: string) {
  cardIndex ??= createSearchIndex(ORACLE_DOCUMENTS)
  const { matches, ...answer } = answerQuery(cardIndex, query)
  return {
    ...answer,
    cards: matches.slice(0, MOST_CARDS).map((match) => {
      const { title, description } = documents.get(match.slug)!
      return { ...match, title, description }
    })
  }
}

/** The answer of the articles, joined by the cards that have every word of the question. */
export function answerWithCards(
  articles: SearchIndex,
  query: string
): SearchAnswer {
  const answer = answerQuery(articles, query)
  const found = findCards(query)
  const isWhole = found.cards.length > 0 && !found.corrected && !found.partial
  // A word that the cards know is not a mistyped one.
  if (!answer.matches.length || (answer.corrected && isWhole)) {
    return { ...found, matches: [] }
  }
  return isWhole ? { ...answer, cards: found.cards } : answer
}
