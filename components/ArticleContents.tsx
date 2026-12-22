import * as React from 'react'

import { type ContentsRow } from '@/lib/article-contents'

/** From the most comfortable to the closest; the last two shorten long titles. */
const FITS = ['roomy', 'snug', 'short', 'tight']
/** The lowest line that can still be read. */
const LOWEST_LINE = 14
const HIGHEST_LINE = 21

export function ContentsLinks({
  rows,
  active,
  onChoose
}: {
  rows: ContentsRow[]
  active?: string
  onChoose?: () => void
}) {
  return rows.map(({ id, text, level, isNumber }) => (
    <a
      key={id}
      href={`#${id}`}
      title={text}
      data-number={isNumber || undefined}
      aria-current={id === active ? 'location' : undefined}
      style={{ '--level': level } as React.CSSProperties}
      onClick={onChoose}
    >
      {text}
    </a>
  ))
}

/**
 * The contents beside an article on a wide screen, the whole of them in sight: the longer the list,
 * the closer its rows. Only a window too low for that scrolls the list, and then it says how many
 * rows are further down and follows the reading.
 */
export function ArticleContents({ rows }: { rows: ContentsRow[] }) {
  const list = React.useRef<HTMLDivElement>(null)
  const [active, setActive] = React.useState<string>()
  const [below, setBelow] = React.useState(0)

  React.useEffect(() => {
    const element = list.current
    if (!element) return
    const isTooLong = () => element.scrollHeight > element.clientHeight

    const count = () => {
      const edge = element.getBoundingClientRect().bottom + 1
      setBelow(
        [...element.children].filter(
          (row) => row.getBoundingClientRect().bottom > edge
        ).length
      )
    }
    const fit = () => {
      element.style.setProperty('--line', `${HIGHEST_LINE}px`)
      for (const step of FITS) {
        element.dataset.fit = step
        if (!isTooLong()) return
      }
      const line = (HIGHEST_LINE * element.clientHeight) / element.scrollHeight
      element.style.setProperty('--line', `${Math.max(LOWEST_LINE, line)}px`)
    }

    fit()
    void document.fonts.ready.then(fit)
    window.addEventListener('resize', fit)
    element.addEventListener('scroll', count, { passive: true })
    // Also when the line under the list comes and takes some of its room.
    const observer = new ResizeObserver(count)
    observer.observe(element)
    return () => {
      window.removeEventListener('resize', fit)
      element.removeEventListener('scroll', count)
      observer.disconnect()
    }
  }, [rows])

  React.useEffect(() => {
    let frame = 0
    const look = () => {
      frame = 0
      // On a phone the list is not shown, and there is nothing to mark.
      if (!list.current?.clientHeight) return
      const line = window.innerHeight / 4
      setActive(
        rows.findLast(({ id }) => {
          const heading = document.getElementById(id)
          return heading && heading.getBoundingClientRect().top < line
        })?.id
      )
    }
    const onMove = () => {
      frame ||= requestAnimationFrame(look)
    }
    look()
    window.addEventListener('scroll', onMove, { passive: true })
    window.addEventListener('resize', onMove)
    return () => {
      window.removeEventListener('scroll', onMove)
      window.removeEventListener('resize', onMove)
      cancelAnimationFrame(frame)
    }
  }, [rows])

  React.useEffect(() => {
    const element = list.current
    const row = element?.querySelector<HTMLElement>('[aria-current]')
    if (!element || !row) return
    element.scrollTo({
      top: row.offsetTop - element.clientHeight / 2,
      behavior: 'smooth'
    })
  }, [active])

  if (!rows.length) return null

  return (
    <nav className='zn-contents' aria-label='Съдържание на статията'>
      <p className='zn-contents-title' aria-hidden='true'>
        Съдържание
      </p>
      <div className='zn-contents-list' ref={list}>
        <ContentsLinks rows={rows} active={active} />
      </div>
      {below > 0 && (
        <button
          type='button'
          className='zn-contents-more'
          onClick={() =>
            list.current?.scrollBy({
              top: list.current.clientHeight * 0.8,
              behavior: 'smooth'
            })
          }
        >
          още {below} надолу <span aria-hidden='true'>↓</span>
        </button>
      )}
    </nav>
  )
}
