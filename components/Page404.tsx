import Link from 'next/link'
import * as React from 'react'

import type { Article } from '@/lib/get-articles'
import { fetchArticleFeed } from '@/lib/article-feed'
import { site } from '@/lib/config'
import { askedFor, useArticleSearch } from '@/lib/search/use-article-search'
import { articleArchivePath } from '@/lib/seo'

import { ArticleCard } from './ArticleCard'
import { Footer } from './Footer'
import { PageHead } from './PageHead'
import { SiteHeader } from './SiteHeader'

/** What a wrong or old address was about: „/meditaciya-za-nachalo“ → „meditaciya za nachalo“. */
function wordsInAddress(path: string): string {
  try {
    const name = decodeURIComponent(path).split('/').findLast(Boolean) ?? ''
    return askedFor(name.replaceAll(/[^\p{L}\p{N}]+/gu, ' '))
  } catch {
    return ''
  }
}

export function Page404() {
  const [articles, setArticles] = React.useState<Article[]>([])
  const [words, setWords] = React.useState('')
  React.useEffect(() => {
    setWords(wordsInAddress(window.location.pathname))
    // Without the articles there is still the search field.
    fetchArticleFeed()
      .then(setArticles)
      .catch(() => {})
  }, [])
  const { results } = useArticleSearch(articles, words)
  const near = words ? results.slice(0, 3) : []

  return (
    <div className='zn-page zn-library'>
      <PageHead site={site} title='Няма такава страница · Извор' noIndex />
      <SiteHeader />
      <main className='zn-page-main'>
        <section className='zn-container zn-missing'>
          <h1 className='zn-archive-title'>Няма такава страница</h1>
          <p>
            Може да е преместена или в адреса да има грешка. Потърси я по дума.
          </p>
          <form
            className='zn-library-search'
            role='search'
            aria-label='Търсене в библиотеката'
            action='/'
          >
            <input
              type='search'
              name='q'
              aria-label='Търси по дума или тема'
              placeholder='Търси по дума или тема…'
              autoComplete='off'
              enterKeyHint='search'
              maxLength={200}
            />
            <button type='submit'>
              Търси <span aria-hidden='true'>→</span>
            </button>
          </form>
          <nav className='zn-missing-links' aria-label='Къде да продължиш'>
            <Link href='/'>Начало</Link>
            <Link href={articleArchivePath()}>Всички статии</Link>
            <Link href='/tags'>Теми</Link>
            <Link href='/prikazki'>Приказки</Link>
          </nav>
        </section>
        {near.length > 0 && (
          <section
            className='zn-container zn-library-section'
            aria-labelledby='near'
          >
            <div className='zn-library-section-head'>
              <h2 id='near'>Може би търсиш</h2>
            </div>
            <div className='zn-grid zn-library-grid'>
              {near.map(({ article, match }) => (
                <ArticleCard
                  key={article.pageId}
                  article={article}
                  variant='catalog'
                  match={match}
                />
              ))}
            </div>
          </section>
        )}
      </main>
      <Footer />
    </div>
  )
}
