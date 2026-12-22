/** A yes or no that this browser remembers. Storage can be blocked; then it simply forgets. */
export function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1'
  } catch {
    return false
  }
}

export function writeFlag(key: string, on: boolean) {
  try {
    if (on) localStorage.setItem(key, '1')
    else localStorage.removeItem(key)
  } catch {
    // Nothing to do: the choice lasts only for this page.
  }
}
