import * as React from 'react'

import { emailProblem, inboxOf, suggestEmail } from '@/lib/email-address'
import { readFlag, writeFlag } from '@/lib/local-flag'
import { articleSlugFromPath } from '@/lib/offline/saved-urls'

const SIGNED_UP = 'zn:letters'
const PRIVACY_URL = 'https://azaira.bg/poveritelnost'

type Status = 'idle' | 'sending' | 'sent'

/** The new articles by email: one field, and what happens next in plain words. */
export function Newsletter() {
  const [email, setEmail] = React.useState('')
  const [status, setStatus] = React.useState<Status>('idle')
  const [problem, setProblem] = React.useState('')
  const [suggestion, setSuggestion] = React.useState('')
  const [signedUp, setSignedUp] = React.useState(false)
  const field = React.useRef<HTMLInputElement>(null)
  const sentTitle = React.useRef<HTMLHeadingElement>(null)
  // An address the reader kept after the hint; it is not questioned twice.
  const kept = React.useRef('')

  React.useEffect(() => {
    setSignedUp(readFlag(SIGNED_UP))
    // What was written before the page woke up.
    if (field.current?.value) setEmail(field.current.value)
  }, [])
  React.useEffect(() => {
    // The form is gone, so take keyboard and screen reader to what replaced it.
    if (status === 'sent') sentTitle.current?.focus({ preventScroll: true })
  }, [status])

  const send = async (address: string) => {
    setProblem('')
    setSuggestion('')
    setStatus('sending')
    try {
      const response = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: address,
          page: articleSlugFromPath(location.pathname),
          leaveEmpty: (
            field.current?.form?.elements.namedItem(
              'leaveEmpty'
            ) as HTMLInputElement | null
          )?.value
        })
      })
      const result = (await response.json()) as { error?: string }
      if (!response.ok) throw new Error(result.error)
      writeFlag(SIGNED_UP, true)
      setStatus('sent')
    } catch (err) {
      setStatus('idle')
      setProblem(
        (err instanceof Error && /[а-я]/i.test(err.message) && err.message) ||
          'Не успяхме да те запишем. Провери връзката и опитай пак.'
      )
      field.current?.focus()
    }
  }

  // An action and not `onSubmit`: React keeps one that was sent before the page woke up, while the
  // browser would load the page again with the address written in its URL.
  const submit = (data: FormData) => {
    if (status === 'sending') return
    const address = String(data.get('email') ?? '').trim()
    setEmail(address)
    const better = suggestEmail(address)
    const wrong = emailProblem(address)
    if (better && (wrong || kept.current !== address)) {
      kept.current = address
      setProblem('')
      setSuggestion(better)
      return
    }
    if (wrong) {
      setSuggestion('')
      setProblem(wrong)
      field.current?.focus()
      return
    }
    void send(address)
  }

  const startOver = () => {
    writeFlag(SIGNED_UP, false)
    setSignedUp(false)
    setEmail('')
    setStatus('idle')
  }

  if (status === 'sent') {
    const inbox = inboxOf(email)
    return (
      <section className='zn-container' id='pisma'>
        <div className='zn-newsletter'>
          <h2 className='zn-newsletter-title' ref={sentTitle} tabIndex={-1}>
            Провери пощата си
          </h2>
          <p className='zn-newsletter-sub'>
            Пращаме ти кратко писмо на <strong>{email.trim()}</strong>. Ако го
            няма до няколко минути, погледни в „Промоции“ и „Спам“.
          </p>
          <div className='zn-newsletter-after'>
            {inbox && (
              <a
                className='zn-btn'
                href={inbox.url}
                target='_blank'
                rel='noopener noreferrer'
              >
                Отвори {inbox.name}
              </a>
            )}
            <button
              type='button'
              className='zn-newsletter-link'
              onClick={startOver}
            >
              Запиши друг адрес
            </button>
          </div>
        </div>
      </section>
    )
  }

  if (signedUp) {
    return (
      <section className='zn-container' id='pisma'>
        <p className='zn-newsletter zn-newsletter-quiet'>
          Новите статии идват и на имейла ти.{' '}
          <button
            type='button'
            className='zn-newsletter-link'
            onClick={startOver}
          >
            Запиши друг адрес
          </button>
        </p>
      </section>
    )
  }

  return (
    <section className='zn-container' id='pisma'>
      <div className='zn-newsletter'>
        <h2 className='zn-newsletter-title'>Новите статии по имейл</h2>
        <p className='zn-newsletter-sub'>
          Пишем ти, когато в Извор излезе нова статия.
        </p>

        <form className='zn-newsletter-form' action={submit} noValidate>
          <label className='sr-only' htmlFor='zn-newsletter-email'>
            Имейл
          </label>
          <input
            ref={field}
            id='zn-newsletter-email'
            className='zn-input'
            type='email'
            name='email'
            inputMode='email'
            autoComplete='email'
            autoCapitalize='none'
            autoCorrect='off'
            spellCheck={false}
            enterKeyHint='send'
            maxLength={254}
            placeholder='ime@abv.bg'
            value={email}
            onChange={(event) => {
              setEmail(event.target.value)
              setProblem('')
              setSuggestion('')
            }}
            aria-invalid={!!problem}
            aria-describedby='zn-newsletter-help zn-newsletter-note'
          />
          {/* Only a robot fills this one. */}
          <input
            className='zn-newsletter-trap'
            type='text'
            name='leaveEmpty'
            tabIndex={-1}
            autoComplete='off'
            aria-hidden='true'
          />
          <button
            className='zn-btn'
            type='submit'
            disabled={status === 'sending'}
          >
            {status === 'sending' ? 'Записваме те…' : 'Запиши ме'}
          </button>
        </form>

        <div
          className='zn-newsletter-note'
          id='zn-newsletter-note'
          role='alert'
        >
          {problem && <span className='zn-newsletter-problem'>{problem}</span>}
          {suggestion && (
            <>
              Може би{' '}
              <button
                type='button'
                className='zn-newsletter-link'
                onClick={() => {
                  setEmail(suggestion)
                  void send(suggestion)
                }}
              >
                {suggestion}
              </button>
              ? Ако е вярно, както е написано, натисни пак „Запиши ме“.
            </>
          )}
        </div>

        <p className='zn-newsletter-consent' id='zn-newsletter-help'>
          Записваш се за писмата на Азайра: новите статии, а понякога и друго
          ново. Отписваш се с един клик.{' '}
          <a href={PRIVACY_URL} target='_blank' rel='noopener noreferrer'>
            Как пазим данните ти
          </a>
        </p>
      </div>
    </section>
  )
}
