/**
 * „Оракул“: 64 painted cards, each with its reading. This part knows nothing of the texts
 * (lib/oracle/cards.ts), so that a page in the browser does not carry all of them.
 */
export const CARD_COUNT = 64

export interface CardSummary {
  number: number
  name: string
  tagline: string
}

export interface CardSection {
  /** The anchor of the heading. */
  id: string
  title: string
  text: string
}

export interface Painting {
  id: string
  title: string
  artist: string
  date: string
  sourceUrl: string
  width: number
  height: number
  /** What to look for in it when the card is this one. */
  reflection: string
}

export interface OracleCard extends CardSummary {
  /** The shadow, the gift and the siddhi, as they are written on the card. */
  qualities: string[]
  /** What the picture shows. */
  picture: string
  guidance: string
  /** The process that the card stands for. */
  title: string
  introduction: string
  sections: CardSection[]
  paintings: Painting[]
}

export const cardPath = (number: number) => `/oracle/${number}`

export const cardPicture = (number: number | 'back') =>
  `/oracle/${String(number).padStart(2, '0')}.webp`

/** What a link to a card shows in a message (app/snimka). */
export const cardSharePicture = (number: number) =>
  `/snimka/oracle-${number}.jpg`

export const paintingPicture = (id: string) => `/oracle/kartini/${id}.webp`

/** The number in an address, if there is such a card: „7“, but not „07“ or „65“. */
export function cardNumber(address: string): number | undefined {
  const number = Number(address)
  return /^[1-9]\d?$/.test(address) && number <= CARD_COUNT ? number : undefined
}

/** A card at random, never the one that is already open. */
export function drawNumber(open?: number): number {
  const number =
    1 + Math.floor(Math.random() * (open ? CARD_COUNT - 1 : CARD_COUNT))
  return open && number >= open ? number + 1 : number
}

/** The picture of what the search has found: „oracle/22“, or the page of all cards. */
export const cardOfSlug = (slug: string): number | 'back' =>
  cardNumber(slug.replace(/^oracle\//, '')) ?? 'back'
