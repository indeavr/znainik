import cs from 'classnames'
import { type GetStaticProps } from 'next'
import Link from 'next/link'

import { Footer } from '@/components/Footer'
import { CardPicture } from '@/components/oracle/CardPicture'
import styles from '@/components/oracle/oracle.module.css'
import { OracleDeck } from '@/components/oracle/OracleDeck'
import { PageHead } from '@/components/PageHead'
import { SiteHeader } from '@/components/SiteHeader'
import { site } from '@/lib/config'
import { ORACLE_CARDS } from '@/lib/oracle/cards'
import { cardPath, type CardSummary } from '@/lib/oracle/oracle'

interface OracleProps {
  cards: CardSummary[]
}

export const getStaticProps: GetStaticProps<OracleProps> = () => ({
  props: {
    cards: ORACLE_CARDS.map(({ number, name, tagline }) => ({
      number,
      name,
      tagline
    }))
  }
})

export default function OraclePage({ cards }: OracleProps) {
  return (
    <div className='zn-page zn-library'>
      <PageHead
        site={site}
        url={`https://${site.domain}/oracle`}
        title='Оракул: 64 карти за съзерцание · Извор'
        description='Изтегли карта или разгледай всичките 64. Всяка има картина, напътствие, прочит и една стъпка за днес.'
        image='/snimka/oracle.jpg'
      />
      <SiteHeader active='oracle' />

      <main className='zn-page-main'>
        <section className={cs('zn-container', styles.hero)}>
          <div className={styles.intro}>
            <p className='zn-library-eyebrow'>64 карти за съзерцание</p>
            <h1>Оракул</h1>
            <p>
              Спри за миг с въпрос, който те занимава, и изтегли карта. Или
              разгледай всичките 64.
            </p>
          </div>
          <OracleDeck cards={cards} />
        </section>

        <section
          className='zn-container zn-library-section'
          aria-labelledby='cards'
        >
          <div className={styles.legend}>
            <h2 id='cards'>Всички карти</h2>
            <p>
              Върху всяка карта има знак от И Дзин и три думи. Сянката е
              моделът, който стеснява, дарбата е възможността в него, а сидхи е
              духовният хоризонт.
            </p>
          </div>
          <ul className={styles.grid}>
            {cards.map(({ number, name }) => (
              <li key={number}>
                <Link href={cardPath(number)} prefetch={false}>
                  <CardPicture
                    number={number}
                    alt={`Карта ${number}: ${name}`}
                    sizes='(max-width: 560px) 45vw, (max-width: 1180px) 25vw, 180px'
                    quality={75}
                  />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <Footer />
    </div>
  )
}
