import * as React from 'react'

import { lettersCall, messageOf } from '@/lib/letters/client'

import styles from './letters.module.css'
import { centerUrl, people } from './LetterStatus'

type Busy = 'test' | 'list' | 'send' | null

/**
 * The last steps: a test to the admin's own inbox, then the real list, and only after its number
 * is typed does anything leave.
 */
export function SendLetter({
  id,
  email,
  save,
  onSent
}: {
  id: string
  email: string
  save: () => Promise<void>
  onSent: () => Promise<void>
}) {
  const [audience, setAudience] = React.useState<{
    total: number
    exact: boolean
  } | null>(null)
  const [list, setList] = React.useState<number | null>(null)
  const [typed, setTyped] = React.useState('')
  const [busy, setBusy] = React.useState<Busy>(null)
  const [tested, setTested] = React.useState(false)
  const [problem, setProblem] = React.useState('')

  React.useEffect(() => {
    let current = true
    lettersCall<{ total: number; exact: boolean }>('/audience')
      .then((result) => current && setAudience(result))
      // Only a hint: the exact number comes with the list.
      .catch(() => {})
    return () => {
      current = false
    }
  }, [])

  const run = async (what: NonNullable<Busy>, action: () => Promise<void>) => {
    setBusy(what)
    setProblem('')
    try {
      await save()
      await action()
    } catch (err) {
      setProblem(messageOf(err))
    } finally {
      setBusy(null)
    }
  }

  const test = () =>
    run('test', async () => {
      await lettersCall(`/${id}/test`, {})
      setTested(true)
    })

  const buildList = () =>
    run('list', async () => {
      const { total } = await lettersCall<{ total: number }>(`/${id}/list`, {})
      setTyped('')
      setList(total)
    })

  const send = () =>
    run('send', async () => {
      await lettersCall(`/${id}/send`, { confirm: typed.trim() })
      await onSent()
    })

  return (
    <section className={styles.card} aria-label='Пращане'>
      <h3 className={styles.cardTitle}>1. Прати го първо на себе си</h3>
      <p>Виж го в пощата си, на телефона и на компютъра.</p>
      <div className={styles.actions}>
        <button
          type='button'
          className={styles.quiet}
          disabled={busy !== null}
          onClick={() => void test()}
        >
          {busy === 'test'
            ? 'Пращам…'
            : tested
              ? 'Прати ми още една проба'
              : 'Прати ми проба'}
        </button>
        {tested && busy !== 'test' && (
          <span role='status'>Пробата тръгна към {email}.</span>
        )}
      </div>

      <h3 className={styles.cardTitle}>2. Прати го на всички</h3>
      {list === null ? (
        <>
          <p>
            Получават го само хората, които са съгласни да им пише Азайра
            {audience &&
              `: ${audience.exact ? '' : 'поне '}${people(audience.total)}`}
            . Отписаните остават извън списъка.
          </p>
          <button
            type='button'
            className='zn-btn'
            disabled={busy !== null}
            onClick={() => void buildList()}
          >
            {busy === 'list' ? 'Събирам списъка…' : 'Събери списъка'}
          </button>
          {busy === 'list' && (
            <p className={styles.hint}>
              Проверявам съгласието на всеки. Може да отнеме до минута.
            </p>
          )}
        </>
      ) : list === 0 ? (
        <p>Още няма човек, съгласен да получава писма.</p>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            void send()
          }}
        >
          <label className={styles.field}>
            <span>
              Писмото ще стигне до <strong>{people(list)}</strong>. Напиши{' '}
              {list}, за да го пратиш.
            </span>
            <input
              className='zn-input'
              type='text'
              inputMode='numeric'
              autoComplete='off'
              // The admin just asked for the list; the number is the next thing to write.
              autoFocus
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
            />
          </label>
          <div className={styles.actions}>
            <button
              type='submit'
              className='zn-btn'
              disabled={busy !== null || typed.trim() !== String(list)}
            >
              {busy === 'send' ? 'Тръгва…' : `Прати до ${people(list)}`}
            </button>
            <button
              type='button'
              className={styles.quiet}
              onClick={() => setList(null)}
            >
              Не сега
            </button>
          </div>
        </form>
      )}
      {problem && (
        <p className={styles.problem} role='alert'>
          {problem}
        </p>
      )}
      <p className={styles.hint}>
        <a href={centerUrl(id)} target='_blank' rel='noopener noreferrer'>
          Други хора или повече настройки, в Азайра
        </a>
      </p>
    </section>
  )
}
