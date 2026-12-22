import { site } from '@/lib/config'

import { Footer } from './Footer'
import { PageHead } from './PageHead'
import { SiteHeader } from './SiteHeader'

export function ErrorPage() {
  return (
    <div className='zn-page zn-library'>
      <PageHead site={site} title='Страницата не се отвори · Извор' noIndex />
      <SiteHeader />
      <main className='zn-page-main'>
        <section className='zn-container zn-missing'>
          <h1 className='zn-archive-title'>Страницата не се отвори</h1>
          <p>Нещо попречи от наша страна. Опитай пак след малко.</p>
          <nav className='zn-missing-links' aria-label='Къде да продължиш'>
            {/* The page itself, asked for again. */}
            <a href=''>Опитай пак</a>
            <a href='/'>Начало</a>
          </nav>
        </section>
      </main>
      <Footer />
    </div>
  )
}
