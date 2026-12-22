/** The same rule as the Azaira API, so an address it would refuse is caught in the form. */
const EMAIL = /^[^\s@<>()",;:]{1,64}@[^\s@<>()",;:]{1,190}\.[a-z]{2,24}$/i

/** The mailboxes most readers here have; a near miss of one is almost always a typo. */
const INBOXES: Record<string, string> = {
  'abv.bg': 'https://www.abv.bg/',
  'gmail.com': 'https://mail.google.com/',
  'mail.bg': 'https://mail.bg/',
  'yahoo.com': 'https://mail.yahoo.com/',
  'outlook.com': 'https://outlook.live.com/mail/',
  'hotmail.com': 'https://outlook.live.com/mail/',
  'icloud.com': 'https://www.icloud.com/mail/',
  'dir.bg': 'https://mail.dir.bg/',
  'proton.me': 'https://mail.proton.me/',
  'protonmail.com': 'https://mail.proton.me/'
}

/** Real providers that only look like a typo of the ones above. */
const LOOKALIKES = new Set([
  'mail.ru',
  'mail.com',
  'email.com',
  'ymail.com',
  'gmx.com',
  'gmx.bg',
  'me.com',
  'live.com'
])

export function cleanEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const email = value.trim().toLowerCase()
  return email.length <= 254 && EMAIL.test(email) ? email : null
}

/** What is wrong with a typed address, in the reader's words, or null when it looks right. */
export function emailProblem(value: string): string | null {
  const email = value.trim()
  if (!email) return 'Напиши имейла си.'
  if (/\p{Script=Cyrillic}/u.test(email)) {
    return 'В имейла има буква на кирилица. Смени клавиатурата и го напиши пак.'
  }
  if (!email.includes('@')) return 'В имейла липсва знакът @.'
  return cleanEmail(email) ? null : 'Провери имейла. Изглежда така: ime@abv.bg'
}

const domainOf = (email: string) =>
  email.trim().toLowerCase().split('@').pop() ?? ''

/** Letters added, dropped, changed or swapped between two words. */
function distance(a: string, b: string): number {
  const rows = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_cell, j) =>
      i === 0 ? j : j ? 0 : i
    )
  )
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1]
      rows[i]![j] = Math.min(
        rows[i - 1]![j]! + 1,
        rows[i]![j - 1]! + 1,
        rows[i - 1]![j - 1]! + (same ? 0 : 1),
        a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]
          ? rows[i - 2]![j - 2]! + 1
          : Infinity
      )
    }
  }
  return rows[a.length]![b.length]!
}

/** „ivan@gmial.com“ → „ivan@gmail.com“; null when the address needs no second look. */
export function suggestEmail(value: string): string | null {
  const email = value.trim().toLowerCase()
  const at = email.lastIndexOf('@')
  if (at < 1) return null
  const domain = domainOf(email)
  if (!domain || INBOXES[domain] || LOOKALIKES.has(domain)) return null

  const name = domain.split('.')[0]!
  const known = Object.keys(INBOXES).find(
    (inbox) =>
      // Only gmail.com and abv.bg use these names, whatever follows the dot.
      ((name === 'gmail' || name === 'abv') && inbox.startsWith(`${name}.`)) ||
      distance(domain, inbox) <= (inbox.length > 8 ? 2 : 1)
  )
  return known ? `${email.slice(0, at)}@${known}` : null
}

/** Where to look for the letter, for the mailboxes we know. */
export function inboxOf(email: string): { name: string; url: string } | null {
  const domain = domainOf(email)
  const url = INBOXES[domain]
  return url ? { name: domain === 'gmail.com' ? 'Gmail' : domain, url } : null
}
