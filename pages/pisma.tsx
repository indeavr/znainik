import { Footer } from '@/components/Footer'
import { LettersDesk } from '@/components/letters/LettersDesk'
import { PageHead } from '@/components/PageHead'
import { SiteHeader } from '@/components/SiteHeader'
import * as config from '@/lib/config'
import { site } from '@/lib/config'

/** For admins: tell everyone who asked for letters about an article (docs/letters.md). */
export default function LettersPage() {
  return (
    <div className='zn-page'>
      <PageHead
        site={site}
        title={`Писма · ${config.name}`}
        description='Писмата за новите статии. Само за админи.'
        noIndex
      />
      <SiteHeader />
      <main className='zn-page-main'>
        <section className='zn-container zn-saved' style={{ maxWidth: 1180 }}>
          <h1 className='zn-saved-title'>Писма</h1>
          <p className='zn-saved-lead'>
            Кажи за нова статия на всички, които искат писма от Азайра.
          </p>
          <LettersDesk />
        </section>
      </main>
      <Footer />
    </div>
  )
}
