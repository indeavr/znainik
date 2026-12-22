import cs from 'classnames'
import Link from 'next/link'
import * as React from 'react'

import { cardPath, type CardSummary, drawNumber } from '@/lib/oracle/oracle'

import { CardPicture } from './CardPicture'
import styles from './oracle.module.css'

/** As long as the turn in oracle.module.css. */
const TURN_MS = 600
const SIZES = '(max-width: 860px) 180px, 280px'

/** The deck: it lies face down, and a drawn card turns over where it lies. */
export function OracleDeck({ cards }: { cards: CardSummary[] }) {
  const [card, setCard] = React.useState<CardSummary>()
  const [isOpen, setIsOpen] = React.useState(false)
  const isDrawing = card !== undefined && !isOpen

  function draw() {
    if (isDrawing) return
    const next = cards[drawNumber(card?.number) - 1]
    setIsOpen(false)
    // Another card takes its place only after the first one is face down again.
    setTimeout(() => setCard(next), card ? TURN_MS : 0)
  }

  return (
    <>
      <div
        className={styles.deck}
        data-open={isOpen}
        data-drawing={isDrawing}
        onClick={isOpen ? undefined : draw}
      >
        <div className={styles.turn}>
          <div className={styles.side} aria-hidden={isOpen}>
            <CardPicture
              number='back'
              alt='Гърбът на картите: огън и вода'
              sizes={SIZES}
              priority
            />
          </div>
          {card && (
            <Link
              className={cs(styles.side, styles.face)}
              href={cardPath(card.number)}
              tabIndex={-1}
              aria-hidden
            >
              <CardPicture
                key={card.number}
                number={card.number}
                sizes={SIZES}
                priority
                onReady={() => setIsOpen(true)}
              />
            </Link>
          )}
        </div>
      </div>

      <div className={styles.drawn}>
        <div aria-live='polite'>
          {card && isOpen && (
            <>
              <h2>{card.name}</h2>
              <p>{card.tagline}</p>
            </>
          )}
        </div>
        <div className={styles.actions}>
          {card && isOpen && (
            <Link className='zn-btn' href={cardPath(card.number)}>
              Прочети картата
            </Link>
          )}
          <button
            type='button'
            className={isOpen ? styles.quiet : 'zn-btn'}
            onClick={draw}
            aria-disabled={isDrawing}
          >
            {isOpen ? 'Изтегли друга' : 'Изтегли карта'}
          </button>
        </div>
      </div>
    </>
  )
}
