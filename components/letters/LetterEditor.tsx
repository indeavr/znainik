import Link from 'next/link'
import * as React from 'react'

import { type Article } from '@/lib/get-articles'
import {
  type ArticleLetter,
  type LetterDraft,
  letterText,
  plainTitle,
  withLetterText
} from '@/lib/letters/article-letter'
import { lettersCall, messageOf } from '@/lib/letters/client'

import styles from './letters.module.css'
import { LetterStatus } from './LetterStatus'
import { SendLetter } from './SendLetter'

/** Long enough not to save every letter, short enough for the preview to feel live. */
const SETTLE_MS = 700

/** One article's letter: what already went out for it, and the draft to write and send. */
export function LetterEditor({
  article,
  letters,
  email,
  reload
}: {
  article: Article
  letters: ArticleLetter[]
  email: string
  reload: () => Promise<void>
}) {
  const gone = letters.filter(
    (letter) =>
      letter.status === 'SENDING' || letter.status === 'DONE' || letter.sent > 0
  )
  const [again, setAgain] = React.useState(false)
  const sending = gone.some((letter) => letter.status === 'SENDING')
  // Once a letter about the article has left, another one starts only when asked for.
  const writing = gone.length === 0 || again

  return (
    <>
      <p>
        <Link href='/pisma' className={styles.back}>
          ← Друга статия
        </Link>
      </p>
      <h2 className={styles.step}>
        „{plainTitle(article.title)}“{' '}
        <a
          className={styles.aside}
          href={`/${article.slug}`}
          target='_blank'
          rel='noopener noreferrer'
        >
          виж статията
        </a>
      </h2>
      {gone.map((letter) => (
        <LetterStatus key={letter.id} letter={letter} reload={reload} />
      ))}
      {writing ? (
        <LetterForm
          slug={article.slug}
          email={email}
          onSent={async () => {
            await reload()
            setAgain(false)
            window.scrollTo({ top: 0 })
          }}
        />
      ) : (
        !sending && (
          <button
            type='button'
            className={styles.quiet}
            onClick={() => setAgain(true)}
          >
            Напиши още едно писмо за тази статия
          </button>
        )
      )}
    </>
  )
}

function LetterForm({
  slug,
  email,
  onSent
}: {
  slug: string
  email: string
  onSent: () => Promise<void>
}) {
  const [id, setId] = React.useState<string | null>(null)
  const [draft, setDraft] = React.useState<LetterDraft | null>(null)
  // What is in the box as typed; the draft holds the same split into paragraphs.
  const [text, setText] = React.useState('')
  // The article's own picture, kept so that it can come back after being taken out.
  const picture = React.useRef<LetterDraft['image']>(null)
  const [preview, setPreview] = React.useState<{
    subject: string
    html: string
  } | null>(null)
  const [saved, setSaved] = React.useState(true)
  // What „Започни отначало“ replaced, until something new is written.
  const [replaced, setReplaced] = React.useState<LetterDraft | null>(null)
  const [problem, setProblem] = React.useState('')

  const open = React.useCallback(
    async (fresh: boolean) => {
      try {
        const opened = await lettersCall<{ id: string; draft: LetterDraft }>(
          '',
          { slug, fresh }
        )
        picture.current ??= opened.draft.image
        setText(letterText(opened.draft))
        setDraft(opened.draft)
        setId(opened.id)
        setSaved(true)
        setProblem('')
        return true
      } catch (err) {
        setProblem(messageOf(err))
        return false
      }
    },
    [slug]
  )
  // One draft per visit: a second request at the same time would start a second one.
  const opening = React.useRef(false)
  React.useEffect(() => {
    if (opening.current) return
    opening.current = true
    void open(false)
  }, [open])

  // The preview comes from the server that sends, so it is the letter as people get it.
  React.useEffect(() => {
    if (!id || !draft?.subject.trim()) return
    let current = true
    const timer = setTimeout(
      () => {
        lettersCall<{ subject: string; html: string }>(`/${id}/preview`, {
          draft
        })
          .then((result) => {
            if (!current) return
            setPreview(result)
            setProblem('')
          })
          .catch((err: unknown) => current && setProblem(messageOf(err)))
      },
      saved ? 0 : SETTLE_MS
    )
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [id, draft, saved])

  const save = React.useCallback(async () => {
    if (!id || !draft) return
    if (!draft.subject.trim()) throw new Error('Писмото няма тема.')
    await lettersCall(`/${id}/save`, { draft })
    setSaved(true)
  }, [id, draft])

  React.useEffect(() => {
    if (saved || !draft?.subject.trim()) return
    const timer = setTimeout(
      () => void save().catch((err: unknown) => setProblem(messageOf(err))),
      SETTLE_MS
    )
    return () => clearTimeout(timer)
  }, [saved, draft, save])

  const change = (next: Partial<LetterDraft>) => {
    setDraft((now) => now && { ...now, ...next })
    setSaved(false)
    setReplaced(null)
  }

  const startOver = async () => {
    const written = draft
    if (await open(true)) setReplaced(written)
  }

  const bringBack = (written: LetterDraft) => {
    setText(letterText(written))
    change(written)
  }

  if (!draft || !id) {
    return problem ? (
      <p className={styles.problem} role='alert'>
        {problem}
      </p>
    ) : (
      <p className={styles.hint}>Приготвям писмото…</p>
    )
  }

  return (
    <div className={styles.editor}>
      <div className={styles.fields}>
        <label className={styles.field}>
          <span>Тема</span>
          <input
            className='zn-input'
            type='text'
            maxLength={200}
            value={draft.subject}
            onChange={(event) => change({ subject: event.target.value })}
            aria-invalid={!draft.subject.trim()}
          />
        </label>
        <label className={styles.field}>
          <span>Текст</span>
          <textarea
            className='zn-input'
            rows={9}
            value={text}
            onChange={(event) => {
              setText(event.target.value)
              change(withLetterText(draft, event.target.value))
            }}
          />
          <span className={styles.hint}>
            Празен ред започва нов абзац. **Две звезди** правят текста по-тъмен,
            а {'{име}'} става първото име на човека, ако го знаем.
          </span>
        </label>
        <label className={styles.field}>
          <span>Бутон</span>
          <input
            className='zn-input'
            type='text'
            maxLength={80}
            value={draft.button?.label ?? ''}
            onChange={(event) =>
              draft.button &&
              change({
                button: { ...draft.button, label: event.target.value }
              })
            }
          />
        </label>
        {picture.current && (
          <label className={styles.check}>
            <input
              type='checkbox'
              checked={!!draft.image}
              onChange={(event) =>
                change({ image: event.target.checked ? picture.current : null })
              }
            />
            С корицата на статията
          </label>
        )}
        <p className={styles.hint}>
          <span role='status'>
            {saved ? 'Запазено като чернова.' : 'Запазвам…'}
          </span>{' '}
          <button
            type='button'
            className={styles.link}
            onClick={() => (replaced ? bringBack(replaced) : void startOver())}
          >
            {replaced ? 'Върни моя текст' : 'Започни отначало'}
          </button>
        </p>
        {problem && (
          <p className={styles.problem} role='alert'>
            {problem}
          </p>
        )}
      </div>

      <Preview preview={preview} />

      <SendLetter id={id} email={email} save={save} onSent={onSent} />
    </div>
  )
}

function Preview({
  preview
}: {
  preview: { subject: string; html: string } | null
}) {
  const [height, setHeight] = React.useState(520)

  return (
    <section className={styles.preview} aria-label='Как ще изглежда'>
      <h3 className={styles.previewTitle}>Така ще го видят</h3>
      {preview ? (
        <>
          <p className={styles.previewSubject}>{preview.subject}</p>
          <iframe
            title='Преглед на писмото'
            srcDoc={preview.html}
            // No scripts; same origin only so that the frame can grow to the letter.
            sandbox='allow-same-origin allow-popups'
            style={{ height }}
            onLoad={(event) => {
              const page = event.currentTarget.contentDocument?.documentElement
              if (page) setHeight(page.scrollHeight)
            }}
          />
        </>
      ) : (
        <p className={styles.hint}>Рисувам писмото…</p>
      )}
    </section>
  )
}
