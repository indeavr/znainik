import * as React from 'react'

import { formatBulgarianDate } from '@/lib/get-page-meta'
import { type ArticleLetter } from '@/lib/letters/article-letter'
import { lettersCall, messageOf } from '@/lib/letters/client'

import styles from './letters.module.css'

/** How many letters the Azaira API sends in a minute. */
const PER_MINUTE = 50

export const people = (count: number) =>
  `${count} ${count === 1 ? 'човек' : 'души'}`

export const centerUrl = (id: string) => `https://azaira.bg/kampanii?id=${id}`

export function statusLine(letter: ArticleLetter): string {
  if (letter.status === 'DRAFT') return 'чернова'
  if (letter.status === 'SENDING') {
    return `праща се: ${letter.sent} от ${letter.total}`
  }
  if (letter.status === 'CANCELLED') {
    return `спряно при ${letter.sent} от ${letter.total}`
  }
  return `пратено до ${people(letter.sent)}`
}

const share = (part: number, whole: number) =>
  whole ? ` (${Math.round((part / whole) * 100)}%)` : ''

/** A letter that already left, or is leaving now. */
export function LetterStatus({
  letter,
  reload
}: {
  letter: ArticleLetter
  reload: () => Promise<void>
}) {
  const [asking, setAsking] = React.useState(false)
  const [problem, setProblem] = React.useState('')
  const { sent, failed, total, opened, clicked } = letter
  const left = Math.max(0, total - sent - failed)
  const date = formatBulgarianDate(new Date(letter.at).getTime())

  const stop = async () => {
    setProblem('')
    try {
      await lettersCall(`/${letter.id}/stop`, {})
      await reload()
      setAsking(false)
    } catch (err) {
      setProblem(messageOf(err))
    }
  }

  return (
    <section className={styles.card} aria-label='Пратено писмо'>
      <h2 className={styles.cardTitle}>
        {letter.status === 'SENDING'
          ? 'Писмото се праща'
          : letter.status === 'CANCELLED'
            ? 'Писмото е спряно'
            : 'Писмото е пратено'}
      </h2>
      {letter.status === 'SENDING' ? (
        <>
          <progress
            className={styles.progress}
            max={total}
            value={sent + failed}
            aria-label='Пратени писма'
          />
          <p>
            {sent} от {total}. Остават около{' '}
            {Math.max(1, Math.ceil(left / PER_MINUTE))} мин. Може да затвориш
            страницата, пращането продължава.
          </p>
          {asking ? (
            <div className={styles.actions}>
              <span>Останалите {left} няма да го получат. Да спре ли?</span>
              <button
                type='button'
                className={styles.quiet}
                onClick={() => void stop()}
              >
                Да, спри
              </button>
              <button
                type='button'
                className={styles.quiet}
                onClick={() => setAsking(false)}
              >
                Не, продължи
              </button>
            </div>
          ) : (
            <button
              type='button'
              className={styles.quiet}
              onClick={() => setAsking(true)}
            >
              Спри пращането
            </button>
          )}
        </>
      ) : (
        <p>
          „{letter.subject}“, {date}: до {people(sent)}
          {letter.status === 'CANCELLED' && ` от ${total}`}. Отворено от{' '}
          {opened}
          {share(opened, sent)}, с клик {clicked}
          {share(clicked, sent)}.
        </p>
      )}
      {failed > 0 && <p>Не стигна до {people(failed)}.</p>}
      {problem && (
        <p className={styles.problem} role='alert'>
          {problem}
        </p>
      )}
      <p className={styles.hint}>
        <a
          href={centerUrl(letter.id)}
          target='_blank'
          rel='noopener noreferrer'
        >
          Кой го получи и кой го отвори
        </a>
      </p>
    </section>
  )
}
