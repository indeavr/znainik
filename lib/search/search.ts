import {
  lettersApart,
  searchTerms,
  soundOf,
  splitText,
  stemOf,
  toCyrillic,
  toWords
} from './words'

/** A part of an article under one heading; the id is the heading's anchor on the page. */
export interface ArticleSection {
  id: string
  title: string
  text: string
}

export interface SearchDocument {
  slug: string
  title: string
  topics: string[]
  description: string
  /** Known only where the full texts are. */
  sections?: ArticleSection[]
}

/** Plain and found text in turn: the found words are at the odd places. */
export type MarkedText = string[]

export interface SearchMatch {
  slug: string
  excerpt?: MarkedText
  /** Where the excerpt is, when it is under a heading. */
  section?: { id: string; title: MarkedText }
}

/** A card of the oracle; the page does not have the list of them, as it has of the articles. */
export interface CardMatch extends SearchMatch {
  title: string
  description: string
}

export interface SearchAnswer {
  matches: SearchMatch[]
  /** The question that was answered, when a word in it looked mistyped. */
  corrected?: string
  /** No article has every word, so these have only some of them. */
  partial?: boolean
  cards?: CardMatch[]
}

type Field = 'title' | 'topics' | 'headings' | 'description' | 'text'

/** How much a word is worth in each part of an article. */
const WORTH: Record<Field, number> = {
  title: 30,
  topics: 20,
  headings: 12,
  description: 6,
  text: 10
}

/** A paragraph of an article, with the heading above it. */
interface Place {
  section: ArticleSection
  heading: string[]
  paragraph: string
  words: string[]
}

interface Entry {
  document: SearchDocument
  places: Place[]
  counts: Record<Field, Map<string, number>>
  /** All words of the title and of the headings with spaces around, to look for a phrase in. */
  title: string
  phrases: string
  length: number
}

export interface SearchIndex {
  entries: Entry[]
  /** Every word in the articles, and how often it is met. */
  words: Map<
    string,
    { stem: string; stemSound: string; sound: string; count: number }
  >
  averageLength: number
}

const inLatin = (word: string) => /[a-z]/.test(word)

/** The same for „meditacia“ and „медитация“, for „wei“ and „вей“. */
const soundOfWord = (word: string) => soundOf(toCyrillic(word))

function countWords(words: string[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const word of words) counts.set(word, (counts.get(word) ?? 0) + 1)
  return counts
}

export function createSearchIndex(documents: SearchDocument[]): SearchIndex {
  const words: SearchIndex['words'] = new Map()
  const entries = documents.map((document): Entry => {
    const sections = document.sections ?? []
    const places = sections.flatMap((section): Place[] => {
      const heading = toWords(section.title)
      return section.text.split('\n').map((paragraph) => ({
        section,
        heading,
        paragraph,
        words: toWords(paragraph)
      }))
    })
    const parts: Record<Field, string[]> = {
      title: toWords(document.title),
      topics: document.topics.flatMap(toWords),
      headings: sections.flatMap(({ title }) => toWords(title)),
      description: toWords(document.description),
      text: places.flatMap(({ words: found }) => found)
    }
    const counts = Object.fromEntries(
      Object.entries(parts).map(([field, list]) => [field, countWords(list)])
    ) as Entry['counts']
    for (const field of Object.values(counts)) {
      for (const [word, count] of field) {
        const known = words.get(word)
        if (known) known.count += count
        else {
          words.set(word, {
            stem: stemOf(word),
            stemSound: soundOf(stemOf(toCyrillic(word))),
            sound: soundOfWord(word),
            count
          })
        }
      }
    }
    return {
      document,
      places,
      counts,
      title: ` ${parts.title.join(' ')} `,
      phrases: ` ${[...parts.headings, ...parts.description, ...parts.text].join(' ')} `,
      length: parts.text.length
    }
  })
  return {
    entries,
    words,
    averageLength:
      entries.reduce((sum, { length }) => sum + length, 0) /
        Math.max(1, entries.length) || 1
  }
}

/** How well a word of the articles answers a searched one. */
const SAME = 1
const ANOTHER_FORM = 0.95
const BEGINS_SO = 0.5
/** Three letters begin too many words to look for them in a whole text. */
const ONLY_IN_TITLES = 0.25

interface Term {
  /** The word as the articles write it. */
  word: string
  forms: Map<string, number>
}

function findTerm(index: SearchIndex, typed: string): Term {
  const forms = new Map<string, number>()
  const stem = stemOf(typed)
  for (const [word, known] of index.words) {
    if (word === typed) forms.set(word, SAME)
    else if (known.stem === stem) forms.set(word, ANOTHER_FORM)
    else if (typed.length >= 3 && word.startsWith(typed)) {
      forms.set(word, typed.length > 3 ? BEGINS_SO : ONLY_IN_TITLES)
    }
  }
  const isLatin = inLatin(typed)
  if (forms.size && !isLatin) return { word: typed, forms }

  // Perhaps the articles write it with the other alphabet.
  const stemSound = soundOf(stemOf(toCyrillic(typed)))
  const sound = soundOfWord(typed)
  let spelled = { word: typed, count: 0 }
  for (const [word, known] of index.words) {
    if (inLatin(word) === isLatin) continue
    if (known.stemSound === stemSound) {
      forms.set(word, ANOTHER_FORM)
      if (known.count > spelled.count && known.sound === sound) {
        spelled = { word, count: known.count }
      }
    } else if (isLatin && sound.length > 3 && known.sound.startsWith(sound)) {
      forms.set(word, BEGINS_SO)
    }
  }
  return { word: spelled.word, forms }
}

/** The closest word that is in the articles, the more frequent of two equally close ones. */
function closestWord(index: SearchIndex, typed: string): string | null {
  const isLatin = inLatin(typed)
  const wanted = isLatin ? soundOfWord(typed) : typed
  if (wanted.length < 4) return null
  const limit = wanted.length < 8 ? 1 : 2
  let best: { word: string; apart: number; count: number } | null = null
  for (const [word, { count, sound }] of index.words) {
    if (word.length < 4 || !/[а-я]/.test(word)) continue
    const apart = lettersApart(wanted, isLatin ? sound : word, limit)
    if (apart > limit) continue
    if (
      !best ||
      apart < best.apart ||
      (apart === best.apart && count > best.count)
    ) {
      best = { word, apart, count }
    }
  }
  return best?.word ?? null
}

function scoreEntry(
  { counts, length, title, phrases }: Entry,
  terms: Term[],
  phrase: string,
  averageLength: number
): { found: number; score: number } {
  let found = 0
  let score = 0
  for (const { forms } of terms) {
    let worth = 0
    for (const field of Object.keys(WORTH) as Field[]) {
      let times = 0
      let quality = 0
      for (const [word, how] of forms) {
        const count = counts[field].get(word)
        if (!count) continue
        if (how === ONLY_IN_TITLES && field !== 'title' && field !== 'topics') {
          continue
        }
        times += count * how
        quality = Math.max(quality, how)
      }
      if (!times) continue
      // In a text the tenth mention adds less than the first, and a long text has more of them.
      const share =
        field === 'text'
          ? times / (times + 1.5 * (0.4 + (0.6 * length) / averageLength))
          : quality
      worth += WORTH[field] * share
    }
    if (worth) found++
    score += worth
  }
  if (title.trim() === phrase) score += 200
  else if (title.includes(` ${phrase} `)) score += 80
  else if (terms.length > 1 && phrases.includes(` ${phrase} `)) score += 25
  return { found, score }
}

function rank(index: SearchIndex, terms: Term[], phrase: string, all: boolean) {
  return index.entries
    .map((entry) => ({
      entry,
      ...scoreEntry(entry, terms, phrase, index.averageLength)
    }))
    .filter(({ found }) => (all ? found === terms.length : found > 0))
    .toSorted((a, b) => b.found - a.found || b.score - a.score)
}

const EXCERPT = 170

/** The paragraph with the most of the words, those in the heading above it included. */
function bestPlace(places: Place[], terms: Term[]): Place | undefined {
  let best: { place: Place; worth: number } | undefined
  for (const place of places) {
    let worth = 0
    for (const { forms } of terms) {
      const [above, inside] = [place.heading, place.words].map((words) => {
        const quality = Math.max(
          0,
          ...words.map((word) => forms.get(word) ?? 0)
        )
        return quality > ONLY_IN_TITLES ? quality : 0
      }) as [number, number]
      // Another word is worth more than the same one twice.
      worth += Math.max(above, inside) + Math.min(above, inside) / 4
    }
    if (worth > (best?.worth ?? 0)) best = { place, worth }
  }
  return best?.place
}

/** What to show of an article: the best paragraph, cut around the words. */
function excerptOf(
  { places }: Entry,
  terms: Term[]
): Pick<SearchMatch, 'excerpt' | 'section'> {
  const place = bestPlace(places, terms)
  if (!place) return {}

  const isFound = (word: string) =>
    terms.some(({ forms }) => (forms.get(word) ?? 0) > ONLY_IN_TITLES)
  const mark = (parts: ReturnType<typeof splitText>): MarkedText => {
    const marked = ['']
    for (const { text, word } of parts) {
      if (isFound(word)) marked.push(text, '')
      else marked[marked.length - 1] += text
    }
    return marked
  }

  const parts = splitText(place.paragraph)
  // When only the heading has the words, the paragraph is shown from its beginning.
  const first = Math.max(
    0,
    parts.findIndex(({ word }) => isFound(word))
  )
  let from = first
  let length = 0
  while (from > 0 && length < EXCERPT / 3) length += parts[--from]!.text.length
  // Begin with a word, not with the comma before it.
  while (from < first && !parts[from]!.word) from++
  if (from <= 2) from = 0
  let to = from
  for (length = 0; to < parts.length && length < EXCERPT; to++) {
    length += parts[to]!.text.length
  }

  const excerpt = mark(parts.slice(from, to))
  if (from > 0) excerpt[0] = `…${excerpt[0]}`
  if (to < parts.length) excerpt.push(`${excerpt.pop()!.trimEnd()}…`)
  const { id, title } = place.section
  return {
    excerpt,
    section: id ? { id, title: mark(splitText(title)) } : undefined
  }
}

/** The question as the articles would write it, to look for it as a phrase. */
function phraseOf(query: string, typed: string[], terms: Term[]): string {
  return toWords(query)
    .map((word) => terms[typed.indexOf(word)]?.word ?? word)
    .join(' ')
}

/** Every word must be in the article, in any of its forms; the best answers come first. */
export function findDocuments(
  index: SearchIndex,
  query: string
): SearchDocument[] {
  const typed = searchTerms(query)
  if (!typed.length) return []
  const terms = typed.map((term) => findTerm(index, term))
  return rank(index, terms, phraseOf(query, typed, terms), true).map(
    ({ entry }) => entry.document
  )
}

/** Like `findDocuments`, but with excerpts, and with a next best answer instead of none. */
export function answerQuery(index: SearchIndex, query: string): SearchAnswer {
  const typed = searchTerms(query)
  if (!typed.length) return { matches: [] }
  let isCorrected = false
  const terms = typed.map((word) => {
    const term = findTerm(index, word)
    const closest = term.forms.size ? null : closestWord(index, word)
    if (!closest) return term
    isCorrected = true
    return findTerm(index, closest)
  })
  const phrase = phraseOf(query, typed, terms)

  let ranked = rank(index, terms, phrase, true)
  const isPartial = !ranked.length && terms.length > 1
  if (isPartial) ranked = rank(index, terms, phrase, false).slice(0, 12)
  if (!ranked.length) return { matches: [] }

  return {
    matches: ranked.map(({ entry }) => ({
      slug: entry.document.slug,
      ...excerptOf(entry, terms)
    })),
    corrected: isCorrected ? phrase : undefined,
    partial: isPartial || undefined
  }
}
