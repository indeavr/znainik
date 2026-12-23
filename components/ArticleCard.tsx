import cs from 'classnames'
import Image from 'next/image'
import Link from 'next/link'
import * as React from 'react'

import type { Article } from '@/lib/get-articles'
import { comesAsItIs } from '@/lib/pictures'
import { type SearchMatch } from '@/lib/search/search'

import { articlePath, FoundText } from './FoundText'

const USUAL_RATIO = 16 / 9

/**
 * How wide a cover of the usual proportions is drawn on a phone, a tablet and a computer. Where its
 * frame is taller, that is more than the frame, which cuts it.
 */
const COVER_WIDTHS = {
  default: ['100vw', '50vw', '400px'],
  lead: ['100vw', '600px', '600px'],
  compact: ['220px', '280px', '280px'],
  catalog: ['180px', '50vw', '400px']
}

/** A cover wider than usual is cut more, so it is drawn wider still. */
function coverSizes(variant: keyof typeof COVER_WIDTHS, ratio = USUAL_RATIO) {
  const more = Math.max(1, ratio / USUAL_RATIO)
  const [phone, tablet, computer] = COVER_WIDTHS[variant].map((width) =>
    width.replace(/\d+/, (number) => `${Math.round(Number(number) * more)}`)
  )
  return `(max-width: 640px) ${phone}, (max-width: 1024px) ${tablet}, ${computer}`
}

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
  variant?: keyof typeof COVER_WIDTHS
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
            unoptimized={comesAsItIs(article.cover)}
            sizes={coverSizes(variant, article.coverRatio)}
            quality={100}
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
