import cs from 'classnames'
import * as React from 'react'

/**
 * A floating button that smoothly returns the reader to the top of the page. On a
 * phone it would sit over the text, so it stays hidden while the reader scrolls
 * down and shows when they scroll back up or near the end of the page.
 */
export function ScrollToTop() {
  const [visible, setVisible] = React.useState(false)

  React.useEffect(() => {
    let ticking = false
    let lastY = window.scrollY || document.documentElement.scrollTop

    function update() {
      ticking = false
      const y = window.scrollY || document.documentElement.scrollTop
      const delta = y - lastY
      lastY = y
      const nearEnd =
        y + window.innerHeight * 2 >= document.documentElement.scrollHeight
      if (y <= 600) setVisible(false)
      else if (nearEnd || delta < -8) setVisible(true)
      else if (delta > 8) setVisible(false)
    }

    function onScroll() {
      if (!ticking) {
        ticking = true
        requestAnimationFrame(update)
      }
    }

    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const onClick = React.useCallback(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  return (
    <button
      type='button'
      aria-label='Нагоре'
      title='Нагоре'
      className={cs('scroll-top', visible && 'is-visible')}
      onClick={onClick}
    >
      <svg viewBox='0 0 24 24' fill='none' aria-hidden='true'>
        <path
          d='M12 19V5M12 5l-6 6M12 5l6 6'
          stroke='currentColor'
          strokeWidth='2'
          strokeLinecap='round'
          strokeLinejoin='round'
        />
      </svg>
    </button>
  )
}
