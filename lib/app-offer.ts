/** The page of an article in the phone app „Извор на Азайра“, and in its web version. */
export const articleInApp = (slug: string) =>
  `https://azaira.bg/izvor/biblioteka/statiya/${slug}`

/** Remembers that the offer to read in the app was closed (lib/local-flag.ts). */
export const APP_OFFER_CLOSED = 'zn:app-offer-closed'
