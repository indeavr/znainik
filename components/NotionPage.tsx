import cs from 'classnames'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { type PageBlock } from 'notion-types'
import { formatDate, getBlockTitle } from 'notion-utils'
import * as React from 'react'
import BodyClassName from 'react-body-classname'
import {
  type NotionComponents,
  NotionRenderer,
  useNotionContext
} from 'react-notion-x'
import { EmbeddedTweet, TweetNotFound, TweetSkeleton } from 'react-tweet'
import { useSearchParam } from 'react-use'

import type * as types from '@/lib/types'
import { getAuthor } from '@/lib/authors'
import { blankSpaceOnlyParagraphs } from '@/lib/blank-paragraphs'
import * as config from '@/lib/config'
import { readingFont } from '@/lib/fonts/reading'
import { getArticleTags } from '@/lib/get-articles'
import { getCanonicalPageId } from '@/lib/get-canonical-page-id'
import { getNotionBlockValue } from '@/lib/get-notion-block-value'
import {
  getPageAuthorName,
  getPageDescription,
  getPagePublishedTimestamp,
  getPageSeoText
} from '@/lib/get-page-meta'
import { mapImageUrl } from '@/lib/map-image-url'
import { getCanonicalPageUrl, mapPageUrl } from '@/lib/map-page-url'
import { searchNotion } from '@/lib/search-notion'
import { sharePicturePath } from '@/lib/share-picture'
import { useDarkMode } from '@/lib/use-dark-mode'
import { useHeadingInPlace } from '@/lib/use-heading-in-place'
import { useWholeIcons } from '@/lib/use-whole-icons'

import { AppOffer } from './AppOffer'
import { ArticleEnd } from './ArticleEnd'
import { ArticleHeader } from './ArticleHeader'
import { ArticlePicture } from './ArticlePicture'
import { AuthorCard } from './AuthorCard'
import { CommentSection } from './comments/CommentSection'
import { Footer } from './Footer'
import { Loading } from './Loading'
import { Newsletter } from './Newsletter'
import { NotionPageHeader } from './NotionPageHeader'
import { Page404 } from './Page404'
import { PageAside } from './PageAside'
import { PageHead } from './PageHead'
import { RelatedPosts } from './RelatedPosts'
import styles from './styles.module.css'
import { ZoomGuard } from './ZoomGuard'

// -----------------------------------------------------------------------------
// dynamic imports for optional components
// -----------------------------------------------------------------------------

const Code = dynamic(() =>
  import('react-notion-x/build/third-party/code').then(async (m) => {
    // add / remove any prism syntaxes here
    await Promise.allSettled([
      // @ts-expect-error Ignore prisma types
      import('prismjs/components/prism-markup-templating.js'),
      // @ts-expect-error Ignore prisma types
      import('prismjs/components/prism-markup.js'),
      // @ts-expect-error Ignore prisma types
      import('prismjs/components/prism-bash.js'),
      // @ts-expect-error Ignore prisma types
      import('prismjs/components/prism-c.js'),
      // @ts-expect-error Ignore prisma types
      import('prismjs/components/prism-cpp.js'),
      // @ts-expect-error Ignore prisma types
      import('prismjs/components/prism-csharp.js'),
      // @ts-expect-error Ignore prisma types
      import('prismjs/components/prism-docker.js'),
      // @ts-expect-error Ignore prisma types
      import('prismjs/components/prism-java.js'),
      // @ts-expect-error Ignore prisma types
      import('prismjs/components/prism-js-templates.js'),
      // @ts-expect-error Ignore prisma types
      import('prismjs/components/prism-coffeescript.js'),
      // @ts-expect-error Ignore prisma types
      import('prismjs/components/prism-diff.js'),
      // @ts-expect-error Ignore prisma types
      import('prismjs/components/prism-git.js'),
      // @ts-expect-error Ignore prisma types
      import('prismjs/components/prism-go.js'),
      // @ts-expect-error Ignore prisma types
      import('prismjs/components/prism-graphql.js'),
      // @ts-expect-error Ignore prisma types
      import('prismjs/components/prism-handlebars.js'),
      // @ts-expect-error Ignore prisma types
      import('prismjs/components/prism-less.js'),
      // @ts-expect-error Ignore prisma types
      import('prismjs/components/prism-makefile.js'),
      // @ts-expect-error Ignore prisma types
      import('prismjs/components/prism-markdown.js'),
      // @ts-expect-error Ignore prisma types
      import('prismjs/components/prism-objectivec.js'),
      // @ts-expect-error Ignore prisma types
      import('prismjs/components/prism-ocaml.js'),
      // @ts-expect-error Ignore prisma types
      import('prismjs/components/prism-python.js'),
      // @ts-expect-error Ignore prisma types
      import('prismjs/components/prism-reason.js'),
      // @ts-expect-error Ignore prisma types
      import('prismjs/components/prism-rust.js'),
      // @ts-expect-error Ignore prisma types
      import('prismjs/components/prism-sass.js'),
      // @ts-expect-error Ignore prisma types
      import('prismjs/components/prism-scss.js'),
      // @ts-expect-error Ignore prisma types
      import('prismjs/components/prism-solidity.js'),
      // @ts-expect-error Ignore prisma types
      import('prismjs/components/prism-sql.js'),
      // @ts-expect-error Ignore prisma types
      import('prismjs/components/prism-stylus.js'),
      // @ts-expect-error Ignore prisma types
      import('prismjs/components/prism-swift.js'),
      // @ts-expect-error Ignore prisma types
      import('prismjs/components/prism-wasm.js'),
      // @ts-expect-error Ignore prisma types
      import('prismjs/components/prism-yaml.js')
    ])
    return m.Code
  })
)

const Collection = dynamic(() =>
  import('react-notion-x/build/third-party/collection').then(
    ({ Collection: NotionCollection }) => {
      function ArticleCollection(
        props: React.ComponentProps<typeof NotionCollection>
      ) {
        const { block, ctx } = props
        if (block.type !== 'page' || block.parent_table !== 'collection') {
          return <NotionCollection {...props} />
        }

        return <ArticleHeader block={block} recordMap={ctx.recordMap} />
      }
      return ArticleCollection
    }
  )
)
const Equation = dynamic(() =>
  import('react-notion-x/build/third-party/equation').then((m) => m.Equation)
)
const Pdf = dynamic(
  () => import('react-notion-x/build/third-party/pdf').then((m) => m.Pdf),
  {
    ssr: false
  }
)
const Modal = dynamic(
  () =>
    import('react-notion-x/build/third-party/modal').then((m) => {
      m.Modal.setAppElement('.notion-viewport')
      return m.Modal
    }),
  {
    ssr: false
  }
)

function Tweet({ id }: { id: string }) {
  const { recordMap } = useNotionContext()
  const tweet = (recordMap as types.ExtendedTweetRecordMap)?.tweets?.[id]

  return (
    <React.Suspense fallback={<TweetSkeleton />}>
      {tweet ? <EmbeddedTweet tweet={tweet} /> : <TweetNotFound />}
    </React.Suspense>
  )
}

const propertyLastEditedTimeValue = (
  { block, pageHeader }: any,
  defaultFn: () => React.ReactNode
) => {
  if (pageHeader && block?.last_edited_time) {
    return `Last updated ${formatDate(block?.last_edited_time, {
      month: 'long'
    })}`
  }

  return defaultFn()
}

const propertyDateValue = (
  { data, schema, pageHeader }: any,
  defaultFn: () => React.ReactNode
) => {
  if (pageHeader && schema?.name?.toLowerCase() === 'published') {
    const publishDate = data?.[0]?.[1]?.[0]?.[1]?.start_date

    if (publishDate) {
      return `${formatDate(publishDate, {
        month: 'long'
      })}`
    }
  }

  return defaultFn()
}

const propertyTextValue = (
  { schema, pageHeader }: any,
  defaultFn: () => React.ReactNode
) => {
  if (pageHeader && schema?.name?.toLowerCase() === 'author') {
    return <b>{defaultFn()}</b>
  }

  return defaultFn()
}

export function NotionPage({
  site,
  recordMap,
  error,
  pageId,
  relatedArticles,
  summary
}: types.PageProps) {
  const router = useRouter()
  const lite = useSearchParam('lite')
  useHeadingInPlace()
  useWholeIcons(pageId)

  const components = React.useMemo<Partial<NotionComponents>>(
    () => ({
      Image: ArticlePicture,
      nextLink: Link,
      Code,
      Collection,
      Equation,
      Pdf,
      Modal,
      Tweet,
      Header: NotionPageHeader,
      propertyLastEditedTimeValue,
      propertyTextValue,
      propertyDateValue
    }),
    []
  )

  // lite mode is for oembed
  const isLiteMode = lite === 'true'

  const { isDarkMode } = useDarkMode()
  // useDarkMode reads localStorage on the client; SSR always gets false. Defer until
  // mount so the first client render matches the server and NotionRenderer avoids a
  // light-mode / dark-mode class hydration mismatch.
  const [darkModeMounted, setDarkModeMounted] = React.useState(false)
  React.useEffect(() => setDarkModeMounted(true), [])
  const darkModeForDom = darkModeMounted ? isDarkMode : false

  const siteMapPageUrl = React.useMemo(() => {
    const params: any = {}
    if (lite) params.lite = lite

    const searchParams = new URLSearchParams(params)
    return site ? mapPageUrl(site, recordMap!, searchParams) : undefined
  }, [site, recordMap, lite])

  const keys = Object.keys(recordMap?.block || {})
  const block = getNotionBlockValue(recordMap?.block?.[keys[0]!])

  // const isRootPage =
  //   parsePageId(block?.id) === parsePageId(site?.rootNotionPageId)
  const isBlogPost =
    block?.type === 'page' && block?.parent_table === 'collection'

  // In articles, a paragraph of only spaces reads as the short pause of an empty line.
  const renderedRecordMap = React.useMemo(
    () =>
      isBlogPost && recordMap ? blankSpaceOnlyParagraphs(recordMap) : recordMap,
    [isBlogPost, recordMap]
  )

  const pageAside = React.useMemo(
    () => (
      <PageAside
        block={block!}
        recordMap={recordMap!}
        isBlogPost={isBlogPost}
      />
    ),
    [block, recordMap, isBlogPost]
  )

  const author = React.useMemo(() => {
    if (!isBlogPost || !block || !recordMap) {
      return getAuthor(undefined)
    }
    return getAuthor(getPageAuthorName(block, recordMap))
  }, [isBlogPost, block, recordMap])

  const canonicalPageUrl =
    site && recordMap ? getCanonicalPageUrl(site, recordMap)(pageId) : undefined

  const footer = React.useMemo(() => {
    if (!isBlogPost) {
      return <Footer />
    }

    const articleTitle =
      block && recordMap ? getBlockTitle(block, recordMap) : ''

    // After the last paragraph: react and share, meet the author, hear about the
    // next article, then the talk and further reading.
    return (
      <>
        {block && (
          <ArticleEnd
            engagementId={block.id}
            title={articleTitle || ''}
            url={canonicalPageUrl || ''}
          />
        )}
        <AuthorCard author={author} />
        <Newsletter />
        {pageId && <CommentSection pageId={pageId} />}
        {pageId && <RelatedPosts pageId={pageId} articles={relatedArticles} />}
        <Footer />
      </>
    )
  }, [
    isBlogPost,
    block,
    recordMap,
    pageId,
    author,
    relatedArticles,
    canonicalPageUrl
  ])

  if (router.isFallback) {
    return <Loading />
  }

  if (error || !site || !recordMap || !block) {
    return <Page404 />
  }

  const title = getBlockTitle(block, recordMap) || site.name

  // Use the Notion page cover image for previews. Ignore custom
  // "Social Image" property to ensure consistency with the article cover.
  const slug = getCanonicalPageId(block.id, recordMap, { uuid: false }) ?? ''
  const coverImage = isBlogPost
    ? sharePicturePath({ slug, modified: block.last_edited_time })
    : mapImageUrl(
        (block as PageBlock).format?.page_cover || config.defaultPageCover,
        block
      )

  const socialDescription =
    getPageDescription(block, recordMap) || config.description

  return (
    <>
      <PageHead
        site={site}
        title={getPageSeoText(block, recordMap, 'title') || title}
        articleTitle={title}
        description={
          getPageSeoText(block, recordMap, 'description') ||
          summary ||
          socialDescription
        }
        image={coverImage}
        url={canonicalPageUrl}
        isBlogPost={isBlogPost}
        topics={getArticleTags(block, recordMap)}
        authorName={author.name}
        publishedTime={getPagePublishedTimestamp(block, recordMap)}
        modifiedTime={block.last_edited_time}
      />

      <ZoomGuard />
      {isLiteMode && <BodyClassName className='notion-lite' />}
      {darkModeForDom && <BodyClassName className='dark-mode' />}

      <NotionRenderer
        header={
          isBlogPost && (
            <>
              <AppOffer slug={slug} />
              <nav
                className='zn-container zn-breadcrumb'
                aria-label='Път до статията'
              >
                <Link href='/'>Начало</Link>
                <span aria-hidden='true'> / </span>
                <span>{title}</span>
              </nav>
            </>
          )
        }
        bodyClassName={cs(
          styles.notion,
          isBlogPost && ['zn-article', readingFont.variable],
          pageId === site.rootNotionPageId && 'index-page'
        )}
        darkMode={darkModeForDom}
        components={components}
        recordMap={renderedRecordMap ?? recordMap}
        rootPageId={site.rootNotionPageId}
        rootDomain={site.domain}
        fullPage={!isLiteMode}
        previewImages={!!recordMap.preview_images}
        forceCustomImages
        showCollectionViewDropdown={false}
        defaultPageIcon={config.defaultPageIcon}
        defaultPageCover={config.defaultPageCover}
        defaultPageCoverPosition={config.defaultPageCoverPosition}
        mapPageUrl={siteMapPageUrl}
        mapImageUrl={mapImageUrl}
        searchNotion={config.isSearchEnabled ? searchNotion : undefined}
        pageAside={pageAside}
        footer={footer}
      />
    </>
  )
}
