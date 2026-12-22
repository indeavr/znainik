import { type NextApiRequest, type NextApiResponse } from 'next'

import { loadArticles } from '@/lib/article-catalog'
import { domain } from '@/lib/config'
import { createRateLimit } from '@/lib/rate-limit'
import { canonicalUrl } from '@/lib/seo'

/** Proves that the site itself is asking: public/<key>.txt says the same. It is not a secret. */
const KEY = '2d7f81c589ecdf77e8c49895823f7f27'
/** A bit over the day between two runs, so that nothing falls in between. */
const RECENT_MS = 26 * 60 * 60_000
/** Anyone can open this address, and engines stop listening to a site that repeats itself. */
const mayTell = createRateLimit(1, 60 * 60_000)

/**
 * Once a day (vercel.json) tells Bing and the engines that share with it which articles are new
 * or changed; DuckDuckGo and ChatGPT search through Bing. Google reads the sitemap instead.
 */
export default async function handler(
  _req: NextApiRequest,
  res: NextApiResponse
) {
  res.setHeader('Cache-Control', 'no-store')
  const origin = `https://${domain}`
  const urlList = (await loadArticles())
    .filter(({ modified }) => modified && Date.now() - modified < RECENT_MS)
    .map(({ slug }) => canonicalUrl(`/${encodeURIComponent(slug)}`, origin))
  if (
    process.env.VERCEL_ENV !== 'production' ||
    !urlList.length ||
    !mayTell(domain)
  ) {
    return res.status(200).json({ told: 0, recent: urlList.length })
  }

  const response = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: domain, key: KEY, urlList }),
    signal: AbortSignal.timeout(20_000)
  })
  if (!response.ok) {
    console.error('indexnow:', response.status, await response.text())
    return res.status(502).json({ told: 0, recent: urlList.length })
  }
  return res.status(200).json({ told: urlList.length })
}
