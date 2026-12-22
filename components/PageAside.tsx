import {
  type Block,
  type ExtendedRecordMap,
  type PageBlock
} from 'notion-types'

import { articleContents } from '@/lib/article-contents'

import { ArticleContents } from './ArticleContents'
import { PageSocial } from './PageSocial'

/**
 * The aside beside a page. Articles keep only their contents list: the old Twitter like and
 * retweet buttons pointed people away from Извор.
 */
export function PageAside({
  block,
  recordMap,
  isBlogPost
}: {
  block: Block
  recordMap: ExtendedRecordMap
  isBlogPost: boolean
}) {
  if (!block) return null
  if (!isBlogPost) return <PageSocial />
  return (
    <ArticleContents rows={articleContents(block as PageBlock, recordMap)} />
  )
}
