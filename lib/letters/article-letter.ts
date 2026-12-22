import { articleSummaries } from '../article-summaries'
import { type Article } from '../get-articles'
import { seoDescription } from '../seo'
import { sharePicturePath } from '../share-picture'

/** Letters go to people's inboxes, so their links are always to the public site. */
const SITE = 'https://izvor.azaira.bg'

/** Past this age an article is no longer „нова“ in a letter. */
const NEW_FOR_MS = 45 * 86_400_000

/** A letter as the campaign center of Azaira keeps it. */
export interface LetterDraft {
  subject: string
  subjectNoName: string
  preheader: string
  image: { file: string; alt: string; href: string } | null
  before: string[]
  after: string[]
  question: string
  button: { label: string; href: string } | null
  closing: string[]
  ps: string
}

/** A campaign that announces an article, without the people in it. */
export interface ArticleLetter {
  id: string
  slug: string
  status: 'DRAFT' | 'SENDING' | 'DONE' | 'CANCELLED'
  subject: string
  total: number
  sent: number
  failed: number
  opened: number
  clicked: number
  /** When an admin sent it; for a draft, when it was started. */
  at: string
}

export type LetterArticle = Pick<
  Article,
  'slug' | 'title' | 'description' | 'cover' | 'date' | 'modified'
>

/** Titles in Notion carry decorative emoji; a subject line reads better without them. */
export function plainTitle(title: string): string {
  return title
    .replaceAll(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '')
    .replaceAll(/\s+/g, ' ')
    .replaceAll(/^[\s–—-]+|[\s–—-]+$/g, '')
    .replaceAll(/\s+-\s+-\s+/g, ' - ')
    .trim()
}

/**
 * The campaign's name tells people what it is and the site which article it is about, whatever
 * happens to the title later.
 */
export function letterName({ title, slug }: LetterArticle): string {
  return `Извор: ${plainTitle(title).slice(0, 108 - slug.length)} (${slug})`
}

export function letterSlug(name: unknown): string | null {
  if (typeof name !== 'string') return null
  return name.match(/^Извор: .*\(([a-z0-9-]+)\)$/)?.[1] ?? null
}

/** An automatic summary stops mid-sentence; in a letter it ends with the last whole one. */
function wholeSentences(text: string): string {
  if (!text.endsWith('…')) return text
  const end = [...text.matchAll(/[.!?](?=\s)/g)].at(-1)?.index ?? 0
  return end > 60 ? text.slice(0, end + 1) : text
}

export function articleLetter(
  article: LetterArticle,
  now = Date.now()
): LetterDraft {
  const title = plainTitle(article.title)
  const summary =
    articleSummaries[article.slug] ?? wholeSentences(article.description)
  const isNew = !!article.date && now - article.date < NEW_FOR_MS
  const link = `${SITE}/${article.slug}?utm_source=email&utm_medium=email&utm_campaign=izvor-${article.slug}`

  return {
    subject: isNew ? `Нова статия: ${title}` : title,
    subjectNoName: '',
    preheader: seoDescription(summary, 140),
    image: article.cover
      ? {
          file: `${SITE}${sharePicturePath(article)}`,
          alt: title,
          href: link
        }
      : null,
    before: [
      isNew
        ? `В Извор, библиотеката на Азайра, излезе нова статия: **${title}**.`
        : `Искам да споделя с Вас една статия от Извор, библиотеката на Азайра: **${title}**.`
    ],
    after: summary ? [summary] : [],
    question: '',
    button: { label: 'Прочетете статията', href: link },
    closing: [],
    ps: ''
  }
}

const paragraphs = (text: string) =>
  text
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean)

/** The letter's text as one piece to write in; the picture keeps its place between paragraphs. */
export const letterText = (draft: LetterDraft) =>
  [...draft.before, ...draft.after].join('\n\n')

export function withLetterText(draft: LetterDraft, text: string): LetterDraft {
  const all = paragraphs(text)
  const split = Math.max(1, draft.before.length)
  return { ...draft, before: all.slice(0, split), after: all.slice(split) }
}
