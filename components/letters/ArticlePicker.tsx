import Image from 'next/image'
import Link from 'next/link'
import * as React from 'react'

import { type Article, sortArticlesByDate } from '@/lib/get-articles'
import { formatBulgarianDate } from '@/lib/get-page-meta'
import { type ArticleLetter, plainTitle } from '@/lib/letters/article-letter'

import styles from './letters.module.css'
import { statusLine } from './LetterStatus'

const FIRST = 8

/** Which article to write about, the newest first, with what was already sent for each. */
export function ArticlePicker({
  articles,
  letters
}: {
  articles: Article[]
  letters: ArticleLetter[]
}) {
  const [all, setAll] = React.useState(false)
  const sorted = sortArticlesByDate(articles)
  const shown = all ? sorted : sorted.slice(0, FIRST)

  return (
    <>
      <h2 className={styles.step}>За коя статия?</h2>
      <ul className={styles.picker}>
        {shown.map((article) => {
          const about = letters.filter((item) => item.slug === article.slug)
          // What already left matters more than a draft started after it.
          const letter =
            about.find((item) => item.status !== 'DRAFT') ?? about[0]
          return (
            <li key={article.pageId}>
              <Link
                href={{ pathname: '/pisma', query: { statia: article.slug } }}
                className={styles.choice}
              >
                {article.cover ? (
                  <Image
                    className={styles.cover}
                    src={article.cover}
                    alt=''
                    width={92}
                    height={60}
                  />
                ) : (
                  <span className={styles.cover} aria-hidden='true' />
                )}
                <span className={styles.choiceText}>
                  <span className={styles.choiceTitle}>
                    {plainTitle(article.title)}
                  </span>
                  <span className={styles.hint}>
                    {article.date ? formatBulgarianDate(article.date) : ''}
                    {letter && ` · ${statusLine(letter)}`}
                  </span>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
      {!all && sorted.length > FIRST && (
        <button
          type='button'
          className={styles.quiet}
          onClick={() => setAll(true)}
        >
          Покажи всички {sorted.length}
        </button>
      )}
    </>
  )
}
