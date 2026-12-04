import { IoCloudOfflineOutline } from '@react-icons/all-files/io5/IoCloudOfflineOutline'
import { IoTrashOutline } from '@react-icons/all-files/io5/IoTrashOutline'
import * as React from 'react'

import { Footer } from '@/components/Footer'
import { PageHead } from '@/components/PageHead'
import { SiteHeader } from '@/components/SiteHeader'
import * as config from '@/lib/config'
import { site } from '@/lib/config'
import { formatBulgarianDate } from '@/lib/get-page-meta'
import {
  canSaveOffline,
  listSaved,
  onSavedChange,
  registerSavedWorker,
  removeSaved,
  type SavedArticle,
  saveListPage
} from '@/lib/offline/saved'
import { savedCopyPath } from '@/lib/offline/saved-urls'

/**
 * The articles kept on this device. Everything here comes from the browser's own
 * storage, so the page is the same with or without internet; the offline worker
 * (public/zapazeni-sw.js) serves it and the saved copies when there is none.
 */
export default function SavedPage() {
  const [articles, setArticles] = React.useState<SavedArticle[] | null>(null)
  const [supported, setSupported] = React.useState(true)
  const [online, setOnline] = React.useState(true)
  // Removing waits a few seconds, so a mistaken tap can be taken back.
  const [removing, setRemoving] = React.useState<SavedArticle | null>(null)
  const removeTimer = React.useRef<number | undefined>(undefined)

  const finishRemoving = React.useCallback((article: SavedArticle | null) => {
    window.clearTimeout(removeTimer.current)
    if (article) void removeSaved(article.slug)
  }, [])

  const startRemoving = (article: SavedArticle) => {
    finishRemoving(removing)
    setRemoving(article)
    removeTimer.current = window.setTimeout(() => {
      setRemoving(null)
      void removeSaved(article.slug)
    }, 5000)
  }

  const undoRemoving = () => {
    window.clearTimeout(removeTimer.current)
    setRemoving(null)
  }

  React.useEffect(() => {
    if (!canSaveOffline()) {
      setSupported(false)
      setArticles([])
      return
    }
    let alive = true
    const load = () =>
      listSaved()
        .catch(() => [])
        .then((list) => {
          if (alive) setArticles(list)
          return list
        })
    void load().then((list) => {
      if (list.length === 0) return
      registerSavedWorker()
      // Keep the offline copy of this page in step with the site.
      if (navigator.onLine) void saveListPage().catch(() => {})
    })
    const stopWatching = onSavedChange(() => void load())

    const updateOnline = () => setOnline(navigator.onLine)
    updateOnline()
    window.addEventListener('online', updateOnline)
    window.addEventListener('offline', updateOnline)
    return () => {
      alive = false
      stopWatching()
      window.removeEventListener('online', updateOnline)
      window.removeEventListener('offline', updateOnline)
    }
  }, [])

  return (
    <div className='zn-page'>
      <PageHead
        site={site}
        title={`Запазени · ${config.name}`}
        description='Статиите, запазени за четене без интернет на това устройство.'
        noIndex
      />
      <SiteHeader active='saved' />
      <main className='zn-page-main'>
        <section className='zn-container zn-saved'>
          <h1 className='zn-saved-title'>Запазени</h1>
          <p className='zn-saved-lead'>
            Статиите, които запазиш, се четат на това устройство и без интернет.
          </p>

          {!online && (
            <p className='zn-saved-offline' role='status'>
              <IoCloudOfflineOutline aria-hidden='true' />
              Няма връзка. Запазените статии се отварят и така.
            </p>
          )}

          {!supported ? (
            <p className='zn-saved-empty'>
              Този браузър не може да пази статии за четене без интернет.
            </p>
          ) : articles === null ? null : articles.length === 0 ? (
            <p className='zn-saved-empty'>
              Още няма запазени статии. Отвори статия и натисни „Запази офлайн“
              под заглавието.
            </p>
          ) : (
            <ul className='zn-saved-list'>
              {articles
                .filter((article) => article.slug !== removing?.slug)
                .map((article) => (
                  <li key={article.slug} className='zn-saved-item'>
                    <a
                      className='zn-saved-link'
                      href={savedCopyPath(article.slug)}
                    >
                      {article.cover ? (
                        <img
                          className='zn-saved-cover'
                          src={article.cover}
                          alt=''
                          loading='lazy'
                        />
                      ) : (
                        <span className='zn-saved-cover' aria-hidden='true' />
                      )}
                      <span className='zn-saved-text'>
                        <span className='zn-saved-name'>{article.title}</span>
                        <span className='zn-saved-meta'>
                          {article.minutes > 0 && `${article.minutes} мин · `}
                          запазена на{' '}
                          <span className='zn-nowrap'>
                            {formatBulgarianDate(article.savedAt)}
                          </span>
                        </span>
                      </span>
                    </a>
                    <button
                      type='button'
                      className='zn-saved-remove'
                      onClick={() => startRemoving(article)}
                      aria-label={`Премахни „${article.title}“ от запазените`}
                      title='Премахни'
                    >
                      <IoTrashOutline aria-hidden='true' />
                    </button>
                  </li>
                ))}
            </ul>
          )}

          {removing && (
            <p className='zn-saved-undo' role='status'>
              <span>„{removing.title}“ е премахната.</span>
              <button type='button' onClick={undoRemoving}>
                Върни
              </button>
            </p>
          )}

          {supported && articles && articles.length > 0 && (
            <p className='zn-saved-hint'>
              Без интернет отвори <strong>izvor.azaira.bg/zapazeni</strong>. На
              телефона можеш да добавиш тази страница на началния екран: оттам
              Извор се отваря направо при запазените, и без връзка.
            </p>
          )}
        </section>
      </main>
      <Footer />
    </div>
  )
}
