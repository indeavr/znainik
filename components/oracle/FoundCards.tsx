import Link from 'next/link'

import { articlePath, FoundText } from '@/components/FoundText'
import { cardOfSlug } from '@/lib/oracle/oracle'
import { type CardMatch } from '@/lib/search/search'

import { CardPicture } from './CardPicture'
import styles from './oracle.module.css'

/** The cards that say what was searched for, after the articles that do. */
export function FoundCards({ cards }: { cards: CardMatch[] }) {
  return (
    <section
      className='zn-container zn-library-section'
      aria-labelledby='found-cards'
    >
      <div className='zn-library-section-head'>
        <h2 id='found-cards'>В „Оракул“</h2>
        <Link href='/oracle' className='zn-library-text-link'>
          Всички карти <span aria-hidden='true'>→</span>
        </Link>
      </div>
      <div className={styles.found}>
        {cards.map((match) => (
          <Link
            key={match.slug}
            href={articlePath(match.slug, match)}
            prefetch={false}
          >
            <CardPicture number={cardOfSlug(match.slug)} sizes='96px' />
            <div>
              <h3>{match.title}</h3>
              <p className='zn-card-found'>
                {match.excerpt ? (
                  <FoundText match={match} />
                ) : (
                  match.description
                )}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}
