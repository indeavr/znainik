import { APP_OFFER_CLOSED, articleInApp } from '@/lib/app-offer'
import { writeFlag } from '@/lib/local-flag'

function close() {
  document.documentElement.dataset.appOffer = 'closed'
  writeFlag(APP_OFFER_CLOSED, true)
}

/**
 * Above an article on a phone: it can be read in the app too. One link serves everyone. The
 * phone hands it to the app where that is installed (public/.well-known/assetlinks.json);
 * elsewhere the browser opens the same article in the app's web version.
 *
 * It comes with the page and only styles hide it, so nothing moves while the page loads.
 */
export function AppOffer({ slug }: { slug: string }) {
  return (
    <aside
      className='zn-app-offer'
      aria-label='Приложението „Извор на Азайра“'
      data-nosnippet=''
    >
      <p>
        <strong>Чети в приложението</strong>
        <span>Извор на Азайра</span>
      </p>
      <a href={articleInApp(slug)} rel='nofollow'>
        Отвори
      </a>
      <button type='button' aria-label='Затвори' onClick={close}>
        <svg viewBox='0 0 24 24' width='20' height='20' aria-hidden='true'>
          <path
            d='M6 6l12 12M18 6 6 18'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            strokeLinecap='round'
          />
        </svg>
      </button>
    </aside>
  )
}
