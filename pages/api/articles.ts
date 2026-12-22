import { type NextApiRequest, type NextApiResponse } from 'next'

import { loadArticles } from '@/lib/article-catalog'

/**
 * JSON feed of all articles ("Есенции") for the ⌘K palette and related posts.
 *
 * Reading Notion takes about three seconds, so nobody waits for it: the edge answers at once with
 * the list it has and renews it behind, and a publish shows from the second request on. The page
 * for letters needs the newest article on the first one and asks with `?fresh=1`.
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'method not allowed' })
  }

  try {
    const articles = await loadArticles()

    res.setHeader(
      'Cache-Control',
      req.query.fresh
        ? 'private, no-store'
        : 'public, s-maxage=30, stale-while-revalidate=86400'
    )
    return res.status(200).json({ articles })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err)
    console.error('api/articles error', message)
    res.setHeader('Cache-Control', 'private, no-store')
    return res
      .status(500)
      .json({ error: 'failed to load articles', articles: [] })
  }
}
