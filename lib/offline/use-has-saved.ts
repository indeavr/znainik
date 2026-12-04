import * as React from 'react'

import { listSaved, onSavedChange } from './saved'

/** Whether this device keeps any saved article; false until the browser answers. */
export function useHasSaved(): boolean {
  const [hasSaved, setHasSaved] = React.useState(false)

  React.useEffect(() => {
    let alive = true
    const check = () =>
      void listSaved()
        .then((list) => alive && setHasSaved(list.length > 0))
        .catch(() => {})
    check()
    const stopWatching = onSavedChange(check)
    return () => {
      alive = false
      stopWatching()
    }
  }, [])

  return hasSaved
}
