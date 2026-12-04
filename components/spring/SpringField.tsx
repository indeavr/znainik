import Image from 'next/image'
import * as React from 'react'

import { startSpringField } from '@/lib/spring-field'
import { useDarkMode } from '@/lib/use-dark-mode'

import spring from './photos/glava-panega-landscape.jpg'

const COMMONS_FILE =
  'https://commons.wikimedia.org/wiki/File:Река_Златна_Панега-Zlatna_Panega_River_-_panoramio_(1).jpg'
const LICENCE = 'https://creativecommons.org/licenses/by/3.0/deed.bg'

/**
 * The background of the home page's top: Glava Panega's pool, faint, with the spring
 * drawn over it (lib/spring-field.ts). Decoration only; the text stays on the page.
 */
export function SpringField() {
  const canvas = React.useRef<HTMLCanvasElement>(null)
  const { isDarkMode } = useDarkMode()

  React.useEffect(() => {
    const element = canvas.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    return startSpringField(element, { dark: isDarkMode, still })
  }, [isDarkMode])

  return (
    <div className='iz-source-bg' aria-hidden='true'>
      <Image
        src={spring}
        alt=''
        fill
        sizes='(min-width: 960px) 62vw, 100vw'
        quality={60}
        className='iz-source-photo'
      />
      <canvas ref={canvas} className='iz-source-canvas' />
    </div>
  )
}

/** The photo's credit, which its licence asks for: one quiet line near the end. */
export function SpringCredit() {
  return (
    <p className='zn-container iz-credit'>
      Фонът горе е Глава Панега, където извира Златна Панега. Снимка:{' '}
      <a href={COMMONS_FILE} target='_blank' rel='noopener noreferrer'>
        Jordani_av
      </a>
      ,{' '}
      <a href={LICENCE} target='_blank' rel='noopener noreferrer license'>
        CC BY 3.0
      </a>
      .
    </p>
  )
}
