import sharp from 'sharp'

import { loadArticles } from '@/lib/article-catalog'
import { cardNumber, cardPicture } from '@/lib/oracle/oracle'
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

/** The cards that a picture shows: one for „oracle-22“, a few for „oracle“ itself. */
function cardsOf(slug: string): number[] | undefined {
  if (slug === 'oracle') return [14, 55, 22]
  const card = cardNumber(slug.replace(/^oracle-/, ''))
  return card && slug.startsWith('oracle-') ? [card] : undefined
}

/** Whole cards on their own colours: they are taller than the shape, and a cut loses the name. */
async function layCards(cards: number[], site: string) {
  const { width, height } = SHARE_PICTURE
  const [margin, gap] = [30, 36]
  const pictures = await Promise.all(
    cards.map(async (card) => {
      const response = await fetch(new URL(cardPicture(card), site), {
        signal: AbortSignal.timeout(30_000)
      })
      if (!response.ok) throw new Error(`card ${response.status}`)
      return sharp(await response.arrayBuffer())
        .resize({ height: height - 2 * margin })
        .toBuffer({ resolveWithObject: true })
    })
  )
  const step = pictures[0]!.info.width + gap
  const left = (width - step * cards.length + gap) / 2
  return (
    sharp(pictures[0]!.data)
      // Behind the cards is the painting alone, without its light frame.
      .extract({ left: 20, top: 20, width: 300, height: 350 })
      .resize({ ...SHARE_PICTURE, fit: 'cover' })
      .blur(24)
      .modulate({ brightness: 0.55 })
      .composite(
        pictures.map(({ data }, place) => ({
          input: data,
          top: margin,
          left: Math.round(left + step * place)
        }))
      )
      .jpeg({ quality: 78, mozjpeg: true })
      .toBuffer()
  )
}

async function send(slug: string, make: Promise<Buffer>, seconds: number) {
  try {
    return new Response(new Uint8Array(await make), {
      headers: {
        'Content-Type': 'image/jpeg',
        'Cache-Control': `public, max-age=${DAY}, s-maxage=${seconds}`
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

/**
 * /snimka/<slug>.jpg: the cover of an article as one light picture. The covers themselves weigh
 * up to 20 MB, and messengers give up on them. The cards of the oracle have theirs here too.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ file: string }> }
) {
  const { file } = await params
  const slug = decodeURIComponent(file).replace(/\.jpg$/, '')
  const cards = cardsOf(slug)
  if (cards) return send(slug, layCards(cards, request.url), DAY)

  const article = (await loadArticles()).find((item) => item.slug === slug)
  if (!article) return new Response(null, { status: 404 })
  if (!article.cover) {
    const picture = new URL('/api/social-image', request.url)
    picture.searchParams.set('id', article.pageId)
    return Response.redirect(picture, 302)
  }

  const isDated = new URL(request.url).searchParams.has('v')
  return send(
    slug,
    cutCover(article.cover, article.coverPosition ?? 0.5),
    isDated ? 365 * DAY : DAY
  )
}
