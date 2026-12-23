import { type ExtendedRecordMap } from 'notion-types'

import { getNotionBlockValue } from './get-notion-block-value'

/** Where Notion gives out the pictures of a page. */
export const NOTION_IMAGE_HOST = 'https://app.notion.com/'

/** The text of an article on a computer: --notion-max-width in styles/notion.css. */
const TEXT_WIDTH = 720
/** On a phone a cover is a golden rectangle: --zn-cover-h in styles/notion.css. */
const PHONE_COVER = 1.618
/**
 * A browser fits a picture into its place more softly than it was prepared. A third more dots
 * than the place has keep it sharp.
 */
const SPARE = 4 / 3

/** `sizes` of a cover. One that is wider than its frame is drawn wider than the screen, and cut. */
export function coverSizes(ratio = 16 / 9): string {
  const share = Math.max(100, Math.round((100 * ratio) / PHONE_COVER))
  return `(min-width: 1200px) 1200px, ${share}vw`
}

/**
 * `sizes` of a picture in the text. On a phone it fills the screen. On a computer half of them are
 * narrower than the text: made smaller in Notion, or beside each other in columns.
 */
export function textPictureSizes(
  src: string,
  recordMap: ExtendedRecordMap
): string {
  const id = /[?&]id=([\da-f-]+)/i.exec(src)?.[1]
  const block = getNotionBlockValue(id ? recordMap.block[id] : undefined)
  const parent = getNotionBlockValue(
    block ? recordMap.block[block.parent_id] : undefined
  )
  const room =
    parent?.type === 'column'
      ? TEXT_WIDTH * (parent.format?.column_ratio ?? 1 / 2)
      : TEXT_WIDTH
  const { block_width, block_page_width, block_full_width } =
    block?.format ?? {}
  const own =
    block_width && !block_page_width && !block_full_width ? block_width : room
  const width = Math.min(room, own)
  // An ordinary monitor gets a picture as wide as the text dot for dot: there is nothing to fit.
  const exact =
    width === TEXT_WIDTH
      ? `(min-width: 800px) and (max-resolution: 1dppx) ${TEXT_WIDTH}px, `
      : ''
  return `${exact}(min-width: 800px) ${Math.round(width * SPARE)}px, 100vw`
}

/** Moving pictures and drawings are not prepared in sizes: they reach the reader as they come. */
export const comesAsItIs = (src: string) => /\.(?:gif|svg)(?:[?#]|$)/i.test(src)

/**
 * Notion has a copy 1024 wide of the larger moving pictures. It fills the text just as well and
 * weighs up to ten times less.
 */
export const lighterPictureUrl = (src: string) =>
  src.startsWith(`${NOTION_IMAGE_HOST}image/`) && /\.gif\?/i.test(src)
    ? `${src}&width=1000`
    : src
