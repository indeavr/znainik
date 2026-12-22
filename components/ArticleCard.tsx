import cs from 'classnames'
import Image from 'next/image'
import Link from 'next/link'
import * as React from 'react'

import type { Article } from '@/lib/get-articles'
import { type SearchMatch } from '@/lib/search/search'

import { articlePath, FoundText } from './FoundText'

function formatDate(date: number | null): string | null {
  if (!date) return null
  try {
    return new Intl.DateTimeFormat('bg-BG', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(new Date(date))
  } catch {
    return null
  }
}

export function ArticleCard({
  article,
  variant = 'default',
  priority = false,
  match
}: {
  article: Article
  variant?: 'default' | 'lead' | 'compact' | 'catalog'
  priority?: boolean
  /** When it was found by its text: the card shows the place and opens the article there. */
  match?: SearchMatch
}) {
  const date = formatDate(article.date)
  const [failedCover, setFailedCover] = React.useState<string | null>(null)

  return (
    <Link
      href={articlePath(article.slug, match)}
      className={cs('zn-card', variant !== 'default' && `zn-card--${variant}`)}
      prefetch={false}
    >
      <div className='zn-card-cover'>
        {article.cover && failedCover !== article.cover ? (
          <Image
            src={article.cover}
            alt=''
            priority={priority}
            fill
            onError={() => setFailedCover(article.cover)}
            unoptimized={/\.gif(?:[?#]|$)/i.test(article.cover)}
            sizes={
              variant === 'compact'
                ? '120px'
                : variant === 'catalog'
                  ? '(max-width: 640px) 96px, (max-width: 1024px) 50vw, 400px'
                  : '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px'
            }
          />
        ) : (
          <div className='zn-card-cover-fallback' aria-hidden='true'>
            {article.emoji || '✦'}
          </div>
        )}
      </div>

      <div className='zn-card-body'>
        <h3 className='zn-card-title'>{article.title}</h3>
        {match?.excerpt ? (
          <p className='zn-card-desc zn-card-found'>
            <FoundText match={match} />
          </p>
        ) : (
          article.description && (
            <p className='zn-card-desc'>{article.description}</p>
          )
        )}

        <div className='zn-card-meta'>
          {article.tags[0] && <span>{article.tags[0]}</span>}
          {article.tags[0] && date && <span className='zn-card-dot' />}
          {date && (
            <time dateTime={new Date(article.date!).toISOString()}>{date}</time>
          )}
        </div>
        {variant === 'lead' && (
          <span className='zn-card-read'>
            Прочети статията <span aria-hidden='true'>↗</span>
          </span>
        )}
      </div>
    </Link>
  )
}
