import sharp from 'sharp'

import { loadArticles } from '@/lib/article-catalog'
import { SHARE_PICTURE } from '@/lib/share-picture'

export const maxDuration = 60

const DAY = 86_400

/** The cover cut as its article shows it: `position` is what was chosen in Notion, from 0 to 1. */
async function cutCover(cover: string, position: number) {
  // Notion and Unsplash both make a picture smaller when asked for its width.
  const url = new URL(cover)
  url.searchParams.set('width', String(SHARE_PICTURE.width))
  if (url.hostname === 'images.unsplash.com') {
    url.searchParams.set('w', String(SHARE_PICTURE.width))
  }
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) })
  if (!response.ok) throw new Error(`cover ${response.status}`)

  const { data, info } = await sharp(await response.arrayBuffer())
    .rotate()
    .resize({ ...SHARE_PICTURE, fit: 'outside' })
    .flatten({ background: '#1f2027' })
    .raw()
    .toBuffer({ resolveWithObject: true })
  return sharp(data, { raw: info })
    .extract({
      ...SHARE_PICTURE,
      left: Math.round((info.width - SHARE_PICTURE.width) / 2),
      top: Math.round((info.height - SHARE_PICTURE.height) * (1 - position))
    })
    .jpeg({ quality: 78, mozjpeg: true })
    .toBuffer()
}

/**
 * /snimka/<slug>.jpg: the cover of an article as one light picture. The covers themselves weigh
 * up to 20 MB, and messengers give up on them.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ file: string }> }
) {
  const { file } = await params
  const slug = decodeURIComponent(file).replace(/\.jpg$/, '')
  const article = (await loadArticles()).find((item) => item.slug === slug)
  if (!article) return new Response(null, { status: 404 })
  if (!article.cover) {
    const picture = new URL('/api/social-image', request.url)
    picture.searchParams.set('id', article.pageId)
    return Response.redirect(picture, 302)
  }

  try {
    const picture = await cutCover(article.cover, article.coverPosition ?? 0.5)
    const isDated = new URL(request.url).searchParams.has('v')
    return new Response(new Uint8Array(picture), {
      headers: {
        'Content-Type': 'image/jpeg',
        'Cache-Control': `public, max-age=${DAY}, s-maxage=${isDated ? 365 * DAY : DAY}`
      }
    })
  } catch (err) {
    console.error('share picture:', slug, err)
    return new Response(null, {
      status: 502,
      headers: { 'Cache-Control': 'no-store' }
    })
  }
}
