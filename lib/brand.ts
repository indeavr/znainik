/**
 * Azaira / Извор brand assets.
 *
 * The full-size marks are in public/logo. What the pages show are small copies of them, about three
 * times the size they are drawn in: the header symbol and the footer wordmark in components/logo,
 * the icons here.
 */
export const brand = {
  siteName: 'Извор',
  alt: 'Azaira Извор',
  /** For search engines. */
  logo: '/logo/logo-square-big.png',
  icons: {
    /** The browser tab. */
    tab: '/logo/icon-48.png',
    large: '/logo/icon-192.png',
    /** The home screen of an iPhone. */
    home: '/logo/icon-180.png'
  }
} as const
