/** A page is shown even when this work cannot be done in time. */
const PATIENCE_MS = 3000
/** After a failure the next pages do not wait for it either. */
const PAUSE_MS = 60_000

/** Runs what a page can do without: it is never a reason for the page not to be made. */
export function optionalWork(name: string) {
  let pausedUntil = 0

  return async function quietly<T>(
    work: () => Promise<T>
  ): Promise<T | undefined> {
    if (Date.now() < pausedUntil) return
    let timer: NodeJS.Timeout | undefined
    try {
      return await Promise.race([
        work(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('too slow')), PATIENCE_MS)
        })
      ])
    } catch (err) {
      pausedUntil = Date.now() + PAUSE_MS
      console.warn(`${name}:`, err instanceof Error ? err.message : err)
    } finally {
      clearTimeout(timer)
    }
  }
}
