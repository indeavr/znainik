import { useRouter } from 'next/router'
import * as React from 'react'

import { AuthPanel } from '@/components/comments/AuthPanel'
import { fetchFreshArticles } from '@/lib/article-feed'
import { signOut, useAuthSession } from '@/lib/auth-client'
import { type Article } from '@/lib/get-articles'
import { type ArticleLetter } from '@/lib/letters/article-letter'
import { lettersCall, messageOf } from '@/lib/letters/client'

import { ArticlePicker } from './ArticlePicker'
import { LetterEditor } from './LetterEditor'
import styles from './letters.module.css'

const SENDING_POLL_MS = 15_000

/** An admin tells everyone who agreed to letters about an article, from here. */
export function LettersDesk() {
  const { session, isPending, error } = useAuthSession()

  if (isPending) return <p className={styles.hint}>Момент…</p>
  if (!session) {
    return (
      <div className={styles.door}>
        {error && (
          <p className={styles.problem} role='alert'>
            {error}
          </p>
        )}
        <AuthPanel
          lead='Писмата се пращат от админ. Влез с профила си в Азайра.'
          signInOnly
        />
      </div>
    )
  }
  if (!session.user.isAdmin) {
    return (
      <div className={styles.door}>
        <p>
          Профилът <strong>{session.user.email}</strong> не е админ, затова не
          може да праща писма.
        </p>
        <button
          type='button'
          className={styles.quiet}
          onClick={() => void signOut()}
        >
          Влез с друг профил
        </button>
      </div>
    )
  }
  return <Desk email={session.user.email} />
}

function Desk({ email }: { email: string }) {
  const router = useRouter()
  const slug =
    typeof router.query.statia === 'string' ? router.query.statia : null
  const [articles, setArticles] = React.useState<Article[] | null>(null)
  const [letters, setLetters] = React.useState<ArticleLetter[] | null>(null)
  const [problem, setProblem] = React.useState('')

  const reload = React.useCallback(async () => {
    const result = await lettersCall<{ letters: ArticleLetter[] }>()
    setLetters(result.letters)
  }, [])

  const load = React.useCallback(() => {
    setProblem('')
    Promise.all([fetchFreshArticles().then(setArticles), reload()]).catch(
      (err: unknown) => setProblem(messageOf(err))
    )
  }, [reload])
  React.useEffect(load, [load])

  const sending = !!letters?.some((letter) => letter.status === 'SENDING')
  React.useEffect(() => {
    if (!sending) return
    const timer = setInterval(
      () => void reload().catch(() => {}),
      SENDING_POLL_MS
    )
    return () => clearInterval(timer)
  }, [sending, reload])

  if (problem) {
    return (
      <div className={styles.door}>
        <p className={styles.problem} role='alert'>
          {problem}
        </p>
        <button type='button' className={styles.quiet} onClick={load}>
          Опитай пак
        </button>
      </div>
    )
  }
  if (!articles || !letters || !router.isReady) {
    return <p className={styles.hint}>Чета статиите и писмата…</p>
  }

  const article = slug && articles.find((item) => item.slug === slug)
  if (!article) {
    return (
      <>
        {slug && (
          <p className={styles.problem} role='alert'>
            Няма публикувана статия на адрес /{slug}. Избери от списъка.
          </p>
        )}
        <ArticlePicker articles={articles} letters={letters} />
      </>
    )
  }
  return (
    <LetterEditor
      key={article.slug}
      article={article}
      letters={letters.filter((letter) => letter.slug === article.slug)}
      email={email}
      reload={reload}
    />
  )
}
