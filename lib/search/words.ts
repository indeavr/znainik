const WORD = /[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu

/** A word as it is compared: lower case, without the stress marks („ѝ“ is „и“). */
export function cleanWord(word: string): string {
  return word
    .normalize('NFKD')
    .replaceAll(/[\u0300\u0301]/g, '')
    .normalize('NFC')
    .toLocaleLowerCase('bg-BG')
}

export function toWords(text: string): string[] {
  return (text.normalize('NFC').match(WORD) ?? []).map(cleanWord)
}

/** The text cut into words and what is between them, so that words can be marked in place. */
export function splitText(text: string): { text: string; word: string }[] {
  const parts: { text: string; word: string }[] = []
  let end = 0
  for (const { 0: found, index } of text.matchAll(WORD)) {
    if (index > end) parts.push({ text: text.slice(end, index), word: '' })
    parts.push({ text: found, word: cleanWord(found) })
    end = index + found.length
  }
  if (end < text.length) parts.push({ text: text.slice(end), word: '' })
  return parts
}

/** Too common to search by; they count only when there is nothing else in the question. */
const COMMON = new Set(
  (
    'а аз ако али бе без би бъда в ви вие във все всеки всички да дали де до ' +
    'е един една едно ето за защо и из или им имам има искам й как каква ' +
    'какви какво какъв като кога когато което които кой която колко към къде ' +
    'ли ме мен ми много мога може на над направя не него нещо нея ни ние но о ' +
    'от по под при с са се си след сме спра справя справям статия статии със ' +
    'съм така те ти то това този трябва тя у че ще я'
  ).split(' ')
)

export function searchTerms(query: string): string[] {
  const words = [...new Set(toWords(query))].slice(0, 10)
  const telling = words.filter((word) => !COMMON.has(word))
  return telling.length ? telling : words
}

/** Article, plural, gender or person, the longest first, and how much of a word must be left. */
const ENDINGS: [ending: string, left: number][] = [
  ['овете', 3],
  ['ията', 3],
  ['иите', 3],
  ['ието', 3],
  ['ове', 3],
  ['ият', 3],
  ['ата', 3],
  ['ята', 3],
  ['ото', 3],
  ['ето', 3],
  ['ите', 3],
  ['ете', 3],
  ['ия', 3],
  ['ии', 3],
  ['ие', 3],
  ['ът', 2],
  ['ят', 3],
  ['ат', 4],
  ['ам', 4],
  ['ям', 4],
  ['аш', 4],
  ['яш', 4],
  ['то', 3],
  ['а', 2],
  ['я', 3],
  ['о', 3],
  ['е', 3],
  ['и', 3],
  ['у', 3],
  ['ю', 3],
  ['й', 3]
]

function withoutEnding(word: string): string {
  // „пътища“ is „път“, but „училища“ is „училище“.
  const short = word.match(/^(.{3})ища(?:та)?$/)?.[1]
  if (short) return short
  // The article of „любовта“ and „мисълта“, but not the end of „места“ or „карта“.
  if (/(?:[вщт]|ъл)та$/.test(word)) return word.slice(0, -2)
  for (const [ending, left] of ENDINGS) {
    const stem = word.slice(0, -ending.length)
    if (
      word.endsWith(ending) &&
      stem.length >= left &&
      /[аеиоуъюя]/.test(stem)
    ) {
      return stem
    }
  }
  return word
}

/**
 * What the forms of a Bulgarian word have in common: „медитации“ and „медитацията“, „вътрешен“ and
 * „вътрешната“, „свят“ and „светове“. A light rule of thumb, not a dictionary.
 */
export function stemOf(word: string): string {
  if (word.length < 3 || !/[а-я]/.test(word)) return word
  let stem = withoutEnding(word)
  // „резултати“ loses its plural first, and only then looks like „резултат“.
  if (/[ая]т$/.test(stem) && stem.length > 5) stem = stem.slice(0, -2)
  // „свят“ and „светове“, „тяло“ and „тела“; but „цяла“ is not „цел“.
  stem = stem.replaceAll(/(?<=[^ц])я(?=.)/g, 'е')
  if (stem.length > 4) {
    stem = stem.replace(/е([нц])$/, '$1').replace(/ъ([^аеиоуъюя])$/, '$1')
  }
  // „облак“ and „облаци“, „диалог“ and „диалози“, „монах“ and „монаси“.
  const last = { ц: 'к', з: 'г', с: 'х' }[stem.at(-1)!]
  return last && stem.length > 3 ? stem.slice(0, -1) + last : stem
}

/** What Bulgarians write with more than one Latin letter, or with a digit, the longest first. */
const TOGETHER: [RegExp, string][] = [
  [/sht|6t/g, 'щ'],
  [/sh|6/g, 'ш'],
  [/ch|4/g, 'ч'],
  [/zh|j(?=[^aou]|$)/g, 'ж'],
  [/ts|tz/g, 'ц'],
  [/ph/g, 'ф'],
  [/kh/g, 'х'],
  [/ck/g, 'к'],
  [/ya|ja|q/g, 'я'],
  [/ia/g, 'ия'],
  [/yu|iu|ju/g, 'ю'],
  [/yo|jo/g, 'йо'],
  [/(?<=[bcdfghklmnpqrstvxz])y(?=[bcdfghklmnpqrstvxz])/g, 'ъ']
]
const LATIN = 'abcdefghijklmnoprstuvwxyz'
const CYRILLIC = 'абцдефгхижклмнопрстуввхйз'

/** A word typed in Latin letters as Bulgarians write it: „meditacia“, „meditaciq“, „6tastie“. */
export function toCyrillic(word: string): string {
  return TOGETHER.reduce(
    (text, [latin, letters]) => text.replaceAll(latin, letters),
    word
  ).replaceAll(/[a-z]/g, (letter) => CYRILLIC[LATIN.indexOf(letter)] ?? letter)
}

/** Letters that Latin typing does not tell apart become one: „сън“ and „сан“, „любов“ and „лубов“. */
export function soundOf(word: string): string {
  return word
    .replaceAll('ъ', 'а')
    .replaceAll('ь', '')
    .replaceAll('й', 'и')
    .replaceAll('ю', 'у')
    .replaceAll('я', 'а')
    .replaceAll('щ', 'шт')
    .replaceAll(/и(?=[аеоу])/g, '')
    .replaceAll(/(.)\1+/g, '$1')
}

/** How many letters apart two words are, a swap of neighbours counting as one; stops at `limit`. */
export function lettersApart(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1
  let before: number[] = []
  let above = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++) {
      const change = a[i - 1] === b[j - 1] ? 0 : 1
      row[j] = Math.min(above[j]! + 1, row[j - 1]! + 1, above[j - 1]! + change)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        row[j] = Math.min(row[j]!, before[j - 2]! + 1)
      }
    }
    if (Math.min(...row) > limit) return limit + 1
    before = above
    above = row
  }
  return above[b.length]!
}
