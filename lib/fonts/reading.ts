import { Literata } from 'next/font/google'

/**
 * Article text: a book face made for long reading on screens. Its plain Cyrillic
 * letter shapes keep the body familiar; the Lora headings keep their Bulgarian
 * forms. Declared here rather than in _app, so only the pages that render Notion
 * content load and preload it.
 */
export const readingFont = Literata({
  subsets: ['latin', 'cyrillic'],
  variable: '--font-reading',
  display: 'swap',
  style: ['normal', 'italic']
})
