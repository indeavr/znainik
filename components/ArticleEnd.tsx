import { ArticleEngagement } from './ArticleEngagement'
import { ShareButtons } from './ShareButtons'

/**
 * One quiet row after the last paragraph: the heart, the view count and sharing.
 * Nothing of it follows the text while the article is being read.
 */
export function ArticleEnd({
  engagementId,
  title,
  url
}: {
  engagementId: string
  title: string
  url: string
}) {
  return (
    <footer className='zn-article-extras zn-article-end'>
      <ArticleEngagement pageId={engagementId} />
      <ShareButtons title={title} url={url} />
      <p className='zn-print-source'>
        От Извор: <span>{url}</span>
      </p>
    </footer>
  )
}
