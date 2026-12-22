import { type Article } from './get-articles'

/** Messengers and networks cut anything else to this shape, each in its own way. */
export const SHARE_PICTURE = { width: 1200, height: 630 }

/**
 * An article's light picture for messengers, networks, search engines and letters
 * (app/snimka). They keep a picture by its address, so an edit gives it a new one.
 */
export function sharePicturePath({
  slug,
  modified
}: Pick<Article, 'slug' | 'modified'>): string {
  const version = modified ? `?v=${modified.toString(36)}` : ''
  return `/snimka/${encodeURIComponent(slug)}.jpg${version}`
}
