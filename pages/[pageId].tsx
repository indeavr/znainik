import { type GetStaticProps } from 'next'
import { parsePageId } from 'notion-utils'

import { NotionPage } from '@/components/NotionPage'
import { loadArticles } from '@/lib/article-catalog'
import { articleSummaries } from '@/lib/article-summaries'
import { domain, isDev, pageUrlOverrides, site } from '@/lib/config'
import { type Article } from '@/lib/get-articles'
import { getCanonicalPageUrl } from '@/lib/map-page-url'
import { namePictures } from '@/lib/name-pictures'
import { cardOfNotionPage } from '@/lib/oracle/notion-card'
import { selectRelatedArticles } from '@/lib/related-articles'
import { resolveNotionPage } from '@/lib/resolve-notion-page'
import { keepArticleText } from '@/lib/search/text-store'
import { settleMentions } from '@/lib/settle-mentions'
import { type PageProps, type Params } from '@/lib/types'

/** The page's own path, when it was asked for by an old address or only by its id. */
function ownPath(
  { recordMap, pageId }: PageProps,
  articles: Article[],
  asked: string
) {
  const { pathname } = new URL(getCanonicalPageUrl(site, recordMap!)(pageId))
  const own = decodeURIComponent(pathname.slice(1))
  // The rows of other databases have names too, but no page opens under them.
  const opens =
    !own || parsePageId(own) || articles.some(({ slug }) => slug === own)
  return opens && own !== asked ? pathname : null
}

export const getStaticProps: GetStaticProps<PageProps, Params> = async (
  context
) => {
  const rawPageId = context.params?.pageId as string

  try {
    const props = await resolveNotionPage(domain, rawPageId)

    if (props.error?.statusCode === 404)
      return { notFound: true, revalidate: 60 }
    // A process from Notion opens as its card in the oracle.
    const card =
      props.recordMap &&
      props.pageId &&
      cardOfNotionPage(props.recordMap, props.pageId)
    if (card) return { redirect: { destination: card, permanent: true } }
    // Include recommendations in the initial HTML so crawlers and readers see them immediately.
    try {
      const articles = await loadArticles()
      const isArticle = articles.some(({ slug }) => slug === rawPageId)
      const destination = isArticle ? null : ownPath(props, articles, rawPageId)
      if (destination) {
        return { redirect: { destination, permanent: true }, revalidate: 60 }
      }
      const summary = articleSummaries[rawPageId]
      if (summary) props.summary = summary
      if (props.recordMap && props.pageId) {
        props.recordMap = namePictures(
          settleMentions(props.recordMap, props.pageId, articles),
          props.pageId
        )
      }
      props.relatedArticles = selectRelatedArticles(
        articles,
        props.pageId || rawPageId
      )
      await keepArticleText(articles, props.pageId, props.recordMap)
    } catch {
      // Optional recommendations must not prevent publishing a readable article.
    }
    return { props, revalidate: 30 }
  } catch (err) {
    console.error('page error', domain, rawPageId, err)

    // we don't want to publish the error version of this page, so
    // let next.js know explicitly that incremental SSG failed
    throw err
  }
}

export async function getStaticPaths() {
  // Use blocking fallback so the first request returns fully rendered HTML
  // with PageHead meta tags (critical for crawlers and previews).
  // In dev and prod, this ensures SSR on initial access.
  if (isDev) {
    return {
      paths: [],
      fallback: 'blocking'
    }
  }

  const articles = await loadArticles()

  // Combine sitemap paths with URL overrides (e.g., /articles, /notes)
  // URL overrides might not be in the sitemap if not directly linked from root
  const allPageIds = [
    ...new Set([
      ...articles.map((article) => article.slug),
      ...Object.keys(pageUrlOverrides)
    ])
  ]

  const staticPaths = {
    paths: allPageIds.map((pageId) => ({ params: { pageId } })),
    fallback: 'blocking'
  }

  return staticPaths
}

export default function NotionDomainDynamicPage(props: PageProps) {
  return <NotionPage {...props} />
}
