import { type NextApiRequest, type NextApiResponse } from 'next'

import { answerWithCards } from '@/lib/oracle/search-cards'
import { type SearchAnswer } from '@/lib/search/search'
import { textIndex } from '@/lib/search/text-store'

/** GET /api/search?q= — the articles and the cards that say it, with the place where they do. */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<SearchAnswer | { error: string }>
) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'method not allowed' })
  }
  const query = typeof req.query.q === 'string' ? req.query.q.slice(0, 100) : ''
  try {
    const answer = answerWithCards(await textIndex(), query)
    res.setHeader(
      'Cache-Control',
      'public, max-age=60, s-maxage=60, stale-while-revalidate=600'
    )
    return res.status(200).json(answer)
  } catch (err) {
    console.error('api/search error', err instanceof Error ? err.message : err)
    res.setHeader('Cache-Control', 'private, no-store')
    return res.status(503).json({ error: 'search is unavailable' })
  }
}
