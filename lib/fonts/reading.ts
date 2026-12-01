import localFont from 'next/font/local'

/**
 * Article text: Noah, a calm sans, in its four real cuts (no synthetic bold or
 * italic). Its lowercase is small for its size, so articles set it larger than
 * the interface text. Declared here rather than in _app, so only the pages that
 * render Notion content load it. Where the files come from: ./noah/SOURCE.md.
 */
export const readingFont = localFont({
  src: [
    { path: './noah/noah-regular.woff2', weight: '400', style: 'normal' },
    { path: './noah/noah-regularitalic.woff2', weight: '400', style: 'italic' },
    { path: './noah/noah-bold.woff2', weight: '700', style: 'normal' },
    { path: './noah/noah-bolditalic.woff2', weight: '700', style: 'italic' }
  ],
  variable: '--font-reading',
  display: 'swap',
  fallback: ['Arial', 'sans-serif']
})
