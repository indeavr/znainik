import { type SearchDocument } from '../search/search'
import texts from './cards.json'
import { cardPath, type OracleCard } from './oracle'
import paintings from './paintings.json'
import { plainReading } from './reading-text'

/** All cards with their texts. Only for the server: they weigh more than half a megabyte. */
export const ORACLE_CARDS: OracleCard[] = texts.map((card) => ({
  ...card,
  paintings: card.paintings.map(({ id, reflection }) => ({
    id,
    reflection,
    ...paintings[id as keyof typeof paintings]
  }))
}))

/** The oracle in the site's search: its own page and every card, at the heading that says it. */
export const ORACLE_DOCUMENTS: SearchDocument[] = [
  {
    slug: 'oracle',
    title: 'Оракул',
    topics: [],
    description: '64 карти за съзерцание'
  },
  ...ORACLE_CARDS.map((card) => ({
    slug: cardPath(card.number).slice(1),
    title: card.name,
    topics: [`Оракул, карта ${card.number}`, ...card.qualities],
    description: `${card.title}. ${card.tagline}`,
    sections: [
      {
        id: '',
        title: '',
        text: `${card.guidance}\n${plainReading(card.introduction)}`
      },
      ...card.sections.map(({ id, title, text }) => ({
        id,
        title,
        text: plainReading(text)
      })),
      {
        id: 'kartini',
        title: 'Три картини за съзерцание',
        text: card.paintings
          .map(
            ({ title, artist, reflection }) =>
              `${title}, ${artist}. ${reflection}`
          )
          .join('\n')
      }
    ]
  }))
]
