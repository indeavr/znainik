/**
 * The marks of Извор.
 *
 * The sign is the one of the phone app „Извор на Азайра“ (public/izvor in the azaira repo), so that
 * the library and the app are known by the same picture. Azaira's own marks are in public/logo; the
 * footer shows a small copy of one.
 */
export const brand = {
  siteName: 'Извор',
  alt: 'Azaira Извор',
  /** For search engines. */
  logo: '/logo/izvor-512.png',
  /** What messengers and networks show for a page without a picture of its own. */
  preview: '/logo/izvor-preview.jpg',
  icons: {
    /** The browser tab: a simpler drawing, to be read at this size. */
    tab: '/logo/izvor-32.png',
    large: '/logo/izvor-192.png',
    /** The home screen of an iPhone. */
    home: '/apple-touch-icon.png'
  }
} as const
