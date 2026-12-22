import { IoCheckmarkCircle } from '@react-icons/all-files/io5/IoCheckmarkCircle'
import { IoCloudDownloadOutline } from '@react-icons/all-files/io5/IoCloudDownloadOutline'
import { IoMailOutline } from '@react-icons/all-files/io5/IoMailOutline'
import { IoPrintOutline } from '@react-icons/all-files/io5/IoPrintOutline'
import * as React from 'react'

import { useIsAdmin } from '@/lib/auth-client'
import { formatBulgarianDate } from '@/lib/get-page-meta'
import {
  canSaveOffline,
  getSaved,
  onSavedChange,
  refreshIfStale,
  saveArticle
} from '@/lib/offline/saved'
import { articleSlugFromPath, SAVED_LIST_PATH } from '@/lib/offline/saved-urls'
import { printArticle, watchPrinting } from '@/lib/print-article'

type SaveState = 'checking' | 'unsupported' | 'idle' | 'saving' | 'saved'

/**
 * Under the byline: keep the article on this device to read offline, or print it
 * (and so save it as a PDF). A saved copy (/zapazeni/<slug>) says so, with the way
 * to the newest version.
 */
export function ArticleTools({
  title,
  minutes
}: {
  title: string
  minutes: number
}) {
  const [slug, setSlug] = React.useState<string | null>(null)
  const [state, setState] = React.useState<SaveState>('checking')
  const [progress, setProgress] = React.useState(0)
  const [failed, setFailed] = React.useState(false)
  const [savedAt, setSavedAt] = React.useState<number | null>(null)
  const [isCopy, setIsCopy] = React.useState(false)
  const [online, setOnline] = React.useState(true)
  // Set right after the reader saves, for the short note that says where it went.
  const [justSaved, setJustSaved] = React.useState(false)
  const isAdmin = useIsAdmin()

  React.useEffect(() => watchPrinting(), [])

  React.useEffect(() => {
    const current = articleSlugFromPath(location.pathname)
    const copy = location.pathname.startsWith(`${SAVED_LIST_PATH}/`)
    setSlug(current)
    setIsCopy(copy)
    // A saved copy is for reading: likes, comments and suggestions need the network.
    if (copy) document.documentElement.dataset.savedCopy = ''

    const updateOnline = () => setOnline(navigator.onLine)
    updateOnline()
    window.addEventListener('online', updateOnline)
    window.addEventListener('offline', updateOnline)

    let alive = true
    const check = async () => {
      if (!current || !canSaveOffline()) return setState('unsupported')
      const saved = await getSaved(current).catch(() => null)
      if (!alive) return
      setSavedAt(saved?.savedAt ?? null)
      setState((now) => (now === 'saving' ? now : saved ? 'saved' : 'idle'))
    }
    void check().then(() => {
      if (current && !copy)
        void refreshIfStale({ slug: current, title, minutes })
    })
    const stopWatching = onSavedChange(() => void check())

    return () => {
      alive = false
      stopWatching()
      window.removeEventListener('online', updateOnline)
      window.removeEventListener('offline', updateOnline)
      delete document.documentElement.dataset.savedCopy
    }
  }, [title, minutes])

  const onSave = async () => {
    if (!slug || state === 'saving') return
    setFailed(false)
    setProgress(0)
    setState('saving')
    try {
      const saved = await saveArticle({ slug, title, minutes }, setProgress)
      setSavedAt(saved.savedAt)
      setState('saved')
      setJustSaved(true)
    } catch {
      setFailed(true)
      setState('idle')
    }
  }

  return (
    <div className='zn-article-tools'>
      <div className='zn-article-tools-row'>
        {state === 'saved' ? (
          <a className='zn-tool' data-done='' href={SAVED_LIST_PATH}>
            <IoCheckmarkCircle aria-hidden='true' />
            Запазена офлайн
          </a>
        ) : (
          state !== 'unsupported' && (
            <button
              type='button'
              className='zn-tool'
              onClick={() => void onSave()}
              disabled={state !== 'idle'}
              aria-busy={state === 'saving'}
              style={
                {
                  '--progress': `${Math.round(progress * 100)}%`
                } as React.CSSProperties
              }
            >
              <IoCloudDownloadOutline aria-hidden='true' />
              {state === 'saving'
                ? `Запазва се… ${Math.round(progress * 100)}%`
                : 'Запази офлайн'}
            </button>
          )
        )}
        <button
          type='button'
          className='zn-tool'
          onClick={() => void printArticle()}
          aria-label='Запази като PDF или отпечатай'
          title='Запази като PDF или отпечатай'
        >
          <IoPrintOutline aria-hidden='true' />
          PDF
        </button>
        {isAdmin && slug && !isCopy && (
          <a className='zn-tool' href={`/pisma?statia=${slug}`}>
            <IoMailOutline aria-hidden='true' />
            Прати по имейл
          </a>
        )}
      </div>

      {justSaved && (
        <p className='zn-article-tools-note' role='status'>
          Готово: статията се чете и без интернет на това устройство.{' '}
          <a href={SAVED_LIST_PATH}>Всички запазени</a>
        </p>
      )}
      {failed && (
        <p className='zn-article-tools-note' role='status'>
          Не се запази.{' '}
          {online ? 'Опитай отново след малко.' : 'Нужна е връзка с интернет.'}
        </p>
      )}
      {isCopy && (
        <p className='zn-article-tools-note'>
          {savedAt
            ? `Копие, запазено на това устройство на ${formatBulgarianDate(savedAt)}`
            : 'Копие, запазено на това устройство.'}
          {online && slug && (
            <>
              {' '}
              <a href={`/${slug}`}>Отвори най-новото</a>
            </>
          )}
        </p>
      )}
    </div>
  )
}
