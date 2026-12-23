import cs from 'classnames'
import { type GetStaticPaths, type GetStaticProps } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/router'

import { Footer } from '@/components/Footer'
import { CardPicture } from '@/components/oracle/CardPicture'
import styles from '@/components/oracle/oracle.module.css'
import { ReadingText } from '@/components/oracle/ReadingText'
import { PageHead } from '@/components/PageHead'
import { ShareButtons } from '@/components/ShareButtons'
import { SiteHeader } from '@/components/SiteHeader'
import { site } from '@/lib/config'
import { ORACLE_CARDS } from '@/lib/oracle/cards'
import {
  CARD_COUNT,
  cardNumber,
  cardPath,
  cardSharePicture,
  drawNumber,
  type OracleCard,
  paintingPicture
} from '@/lib/oracle/oracle'
import { serializeJsonLd } from '@/lib/seo'

type Neighbour = Pick<OracleCard, 'number' | 'name'>

interface CardProps {
  card: OracleCard
  previous: Neighbour
  next: Neighbour
}

export const getStaticPaths: GetStaticPaths = () => ({
  paths: ORACLE_CARDS.map(({ number }) => cardPath(number)),
  fallback: false
})

export const getStaticProps: GetStaticProps<CardProps> = ({ params }) => {
  const place = cardNumber(String(params?.card))! - 1
  // The deck is a circle: after the last card comes the first.
  const neighbour = (step: number): Neighbour => {
    const { number, name } =
      ORACLE_CARDS[(place + step + CARD_COUNT) % CARD_COUNT]!
    return { number, name }
  }
  return {
    props: {
      card: ORACLE_CARDS[place]!,
      previous: neighbour(-1),
      next: neighbour(1)
    }
  }
}

export default function OracleCardPage({ card, previous, next }: CardProps) {
  const router = useRouter()
  const { number, name } = card
  const origin = `https://${site.domain}`
  const url = `${origin}${cardPath(number)}`

  return (
    <div className='zn-page zn-library'>
      <PageHead
        site={site}
        url={url}
        title={`${name}: карта ${number} от „Оракул“ · Извор`}
        description={`${card.title}. ${card.tagline}. Напътствие, прочит и една стъпка за днес.`}
        image={cardSharePicture(number)}
      />
      <script
        type='application/ld+json'
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd({
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              ['Начало', `${origin}/`],
              ['Оракул', `${origin}/oracle`],
              [name, url]
            ].map(([label, item], index) => ({
              '@type': 'ListItem',
              position: index + 1,
              name: label,
              item
            }))
          })
        }}
      />
      <SiteHeader active='oracle' />

      <main className='zn-page-main'>
        <div className={cs('zn-container', styles.layout)}>
          <div className={styles.aside}>
            <Link href='/oracle' className='zn-back-link'>
              ← Всички карти
            </Link>
            <CardPicture
              number={number}
              alt={`Карта ${number}: ${name}`}
              sizes='(max-width: 860px) 260px, 340px'
              priority
            />
            <p>{card.picture}</p>
          </div>

          <article className={styles.reading}>
            <header>
              <p className='zn-library-eyebrow'>
                Карта {number} от {CARD_COUNT}
              </p>
              <h1>{name}</h1>
              <p className={styles.tagline}>{card.tagline}</p>
            </header>

            <section className={styles.guidance} aria-labelledby='napatstvie'>
              <h2 id='napatstvie'>Напътствие</h2>
              <p>{card.guidance}</p>
            </section>

            <h2>
              <span>Процес {number}</span>
              {card.title}
            </h2>
            <ReadingText text={card.introduction} />

            {card.sections.map(({ id, title, text }) => (
              <section key={id} aria-labelledby={id}>
                <h2 id={id}>{title}</h2>
                <ReadingText text={text} />
              </section>
            ))}

            <section aria-labelledby='kartini'>
              <h2 id='kartini'>Три картини за съзерцание</h2>
              <p>
                Три образа, през които можеш да усетиш различни страни на
                процеса.
              </p>
              {card.paintings.map((painting) => (
                <figure key={painting.id} className={styles.painting}>
                  <Image
                    src={paintingPicture(painting.id)}
                    alt={`${painting.title}, ${painting.artist}`}
                    width={painting.width}
                    height={painting.height}
                    sizes='(max-width: 760px) 92vw, 680px'
                    quality={100}
                  />
                  <figcaption>
                    <p>{painting.reflection}</p>
                    <a
                      href={painting.sourceUrl}
                      target='_blank'
                      rel='noopener noreferrer'
                    >
                      „{painting.title}“
                    </a>
                    , {painting.artist}, {painting.date}
                  </figcaption>
                </figure>
              ))}
            </section>

            <footer className={styles.sources}>
              <p>
                Прочитът е авторски синтез на Азайра. И Дзин и Ген Ключовете
                дават символен език за размисъл и съзерцание. Източници: Дамо
                Митчел, „Yi Jing: Classic of Change“; Ричард Ръд, „The Gene
                Keys“ и „The 64 Ways“. Картините са обществено достояние.
              </p>
              <ShareButtons title={name} url={url} />
            </footer>
          </article>
        </div>

        <nav
          className={cs('zn-container', styles.more)}
          aria-label='Други карти'
        >
          <NeighbourLink card={previous} label='Предишна' />
          <button
            type='button'
            className='zn-btn'
            onClick={() => void router.push(cardPath(drawNumber(number)))}
          >
            Изтегли друга карта
          </button>
          <NeighbourLink card={next} label='Следваща' />
        </nav>
      </main>
      <Footer />
    </div>
  )
}

function NeighbourLink({ card, label }: { card: Neighbour; label: string }) {
  return (
    <Link href={cardPath(card.number)} className={styles.neighbour}>
      <CardPicture number={card.number} sizes='72px' />
      <span>
        <small>{label}</small>
        {card.name}
      </span>
    </Link>
  )
}
