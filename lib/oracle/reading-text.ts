/** A part of a reading, which is written in light Markdown. */
export type ReadingBlock =
  | { kind: 'heading' | 'quote' | 'paragraph'; text: string }
  | { kind: 'list' | 'steps'; items: string[] }

const withoutMark = (block: string, mark: RegExp) =>
  block.split('\n').map((line) => line.replace(mark, ''))

export function readingBlocks(text: string): ReadingBlock[] {
  return text.split('\n\n').map((block): ReadingBlock => {
    if (block.startsWith('### '))
      return { kind: 'heading', text: block.slice(4) }
    if (block.startsWith('> ')) {
      return { kind: 'quote', text: withoutMark(block, /^> ?/).join(' ') }
    }
    if (block.startsWith('- ')) {
      return { kind: 'list', items: withoutMark(block, /^- /) }
    }
    if (block.startsWith('1. ')) {
      return { kind: 'steps', items: withoutMark(block, /^\d+\. /) }
    }
    return { kind: 'paragraph', text: block }
  })
}

/** Plain and bold text in turn: the bold is at the odd places. */
export const boldParts = (text: string) => text.split('**')

/** The words alone, a line for each paragraph, for searching in them. */
export const plainReading = (text: string) =>
  readingBlocks(text)
    .flatMap((block) => ('items' in block ? block.items : block.text))
    .join('\n')
    .replaceAll('**', '')
