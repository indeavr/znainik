import assert from 'node:assert/strict'
import { afterEach, mock, test } from 'node:test'

import { POST as subscribe } from '../app/api/subscribe/route'
import { articleSummaries } from '../lib/article-summaries'
import { gcApiUrl } from '../lib/auth'
import {
  cleanEmail,
  emailProblem,
  inboxOf,
  suggestEmail
} from '../lib/email-address'
import {
  articleLetter,
  letterName,
  letterSlug,
  letterText,
  plainTitle,
  withLetterText
} from '../lib/letters/article-letter'
import * as mailDomain from '../lib/mail-domain'
import { clientKey, createRateLimit } from '../lib/rate-limit'

const DAY = 86_400_000
const now = Date.UTC(2026, 11, 22)
const article = {
  slug: 'inner-fire',
  title: 'Събуди Огъня',
  description: 'Нашият огън е нашето внимание!',
  cover: 'https://www.notion.so/image/x.png',
  date: now - 3 * DAY,
  modified: now
}

void test('a typed address: cleaned, explained when wrong, never blocked for a name', () => {
  assert.equal(cleanEmail('  Reader@Example.COM '), 'reader@example.com')
  assert.equal(cleanEmail('reader@example'), null)
  assert.equal(cleanEmail('a b@example.com'), null)
  assert.equal(cleanEmail(undefined), null)

  assert.equal(emailProblem('ivan.petrov+izvor@abv.bg'), null)
  assert.match(emailProblem('')!, /Напиши/)
  // The „а“ is Cyrillic: it looks right and never arrives.
  assert.match(emailProblem('ivаn@abv.bg')!, /кирилица/)
  assert.match(emailProblem('ivan.abv.bg')!, /@/)
  assert.match(emailProblem('ivan@abv')!, /ime@abv\.bg/)
})

void test('a near miss of a well-known mailbox gets a suggestion, a real one does not', () => {
  for (const [typed, meant] of [
    ['ivan@gmial.com', 'ivan@gmail.com'],
    ['ivan@gmail.con', 'ivan@gmail.com'],
    ['ivan@gmail.bg', 'ivan@gmail.com'],
    ['ivan@gmail', 'ivan@gmail.com'],
    ['ivan@abv.gb', 'ivan@abv.bg'],
    ['ivan@abv.com', 'ivan@abv.bg'],
    ['Ivan@Yaho.com', 'ivan@yahoo.com'],
    ['ivan@hotmial.com', 'ivan@hotmail.com']
  ]) {
    assert.equal(suggestEmail(typed!), meant, typed)
  }
  for (const real of [
    'ivan@abv.bg',
    'ivan@mail.bg',
    'ivan@mail.ru',
    'ivan@gmx.bg',
    'ivan@azaira.bg',
    'ivan@uni-sofia.bg',
    'ivan@yahoo.co.uk',
    'ivan@tu.bg',
    'ivan',
    ''
  ]) {
    assert.equal(suggestEmail(real), null, real)
  }
  assert.deepEqual(inboxOf('a@gmail.com'), {
    name: 'Gmail',
    url: 'https://mail.google.com/'
  })
  assert.equal(inboxOf('a@azaira.bg'), null)
})

const from = (headers: Record<string, string>) =>
  clientKey(new Request('http://localhost', { headers }))

void test('the limit lets a room of people through and stops a script', () => {
  const mayTry = createRateLimit(3, 1000)
  assert.deepEqual(
    [0, 1, 2, 3, 4].map((ms) => mayTry('a', ms)),
    [true, true, true, false, false]
  )
  assert.equal(mayTry('b', 5), true)
  assert.equal(mayTry('a', 1000), true)

  assert.equal(from({ 'x-real-ip': '1.1.1.1' }), '1.1.1.1')
  assert.equal(from({ 'x-forwarded-for': 'made-up, 2.2.2.2' }), '2.2.2.2')
})

const base = 'http://localhost:3410'
const originalFetch = globalThis.fetch
const sent: { url: string; body: unknown }[] = []
const send = (body: unknown, origin = base) =>
  subscribe(
    new Request(`${base}/api/subscribe`, {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json' },
      body: JSON.stringify(body)
    })
  )

afterEach(() => {
  globalThis.fetch = originalFetch
  mock.restoreAll()
  sent.length = 0
})

function mockAzaira(status = 200, message?: string) {
  globalThis.fetch = (async (url, init) => {
    sent.push({ url: String(url), body: JSON.parse(String(init?.body)) })
    return Response.json(message ? { message } : { ok: true }, { status })
  }) as typeof fetch
}

const problem = async (body: unknown, origin?: string) => {
  const response = await send(body, origin)
  const { error } = (await response.json()) as { error: string }
  return [response.status, error] as const
}

void test('the form passes the address on with the article it was left on', async () => {
  mockAzaira()
  // „localhost“ needs no network: it has an address in every resolver or none at all.
  const response = await send({ email: 'Reader@gmail.com', page: 'wuwei' })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { ok: true })
  assert.deepEqual(sent, [
    {
      url: `${gcApiUrl}/email/izvor-letters`,
      body: { email: 'reader@gmail.com', source: 'izvor:wuwei' }
    }
  ])
  await send({ email: 'reader@gmail.com', page: '../../x' })
  assert.deepEqual(sent.at(-1)!.body, {
    email: 'reader@gmail.com',
    source: 'izvor'
  })
})

void test('the form says what went wrong, and nothing leaves for a wrong request', async () => {
  mockAzaira()
  assert.equal(
    (await problem({ email: 'reader@gmail.com' }, 'https://evil.example'))[0],
    403
  )
  assert.deepEqual(await problem({ email: 'reader' }), [
    400,
    'В имейла липсва знакът @.'
  ])
  assert.equal(
    (await problem({ email: 'reader@gmail.com', leaveEmpty: 'x' }))[0],
    400
  )
  assert.equal(sent.length, 0)

  mockAzaira(500, 'Internal server error')
  const [status, error] = await problem({ email: 'reader@gmail.com' })
  assert.equal(status, 503)
  assert.match(error, /Опитай пак/)
  assert.doesNotMatch(error, /Internal/)
})

void test('a domain without mail is refused only when that is certain', async () => {
  assert.equal(
    await mailDomain.canReceiveMail('nema-takav-domein.invalid'),
    false
  )
})

void test('a letter introduces the article, with links to the public site only', () => {
  const letter = articleLetter(article, now)
  assert.equal(letter.subject, 'Нова статия: Събуди Огъня')
  assert.match(letter.before[0]!, /излезе нова статия: \*\*Събуди Огъня\*\*/)
  assert.deepEqual(letter.after, ['Нашият огън е нашето внимание!'])
  assert.match(
    letter.image!.file,
    /^https:\/\/izvor\.azaira\.bg\/snimka\/inner-fire\.jpg\?v=[a-z0-9]{1,20}$/
  )
  assert.equal(
    letter.button!.href,
    'https://izvor.azaira.bg/inner-fire?utm_source=email&utm_medium=email&utm_campaign=izvor-inner-fire'
  )

  const older = articleLetter({ ...article, date: now - 200 * DAY }, now)
  assert.equal(older.subject, 'Събуди Огъня')
  assert.doesNotMatch(older.before[0]!, /нова/)
  assert.equal(articleLetter({ ...article, cover: null }, now).image, null)
})

const about = (description: string, slug = 'new-one') =>
  articleLetter({ ...article, slug, description }, now).after

void test('a letter never stops in the middle of a sentence', () => {
  const whole =
    'Първото изречение е достатъчно дълго, за да застане само в едно писмо.'
  assert.deepEqual(about(`${whole} Второто прекъсва по средата на…`), [whole])
  assert.deepEqual(about(whole), [whole])
  // Too little is left before the cut, so the reader gets all of it.
  assert.deepEqual(about('Кратко. А после дълга мисъл без край…'), [
    'Кратко. А после дълга мисъл без край…'
  ])
  assert.deepEqual(about('Здравейте приятели!', 'kenosis'), [
    articleSummaries.kenosis
  ])
})

void test('decorative emoji stay out of subjects', () => {
  assert.equal(
    plainTitle('🌀\u00A012те Сфери 🌀\u00A0 - Операционна Система за Душата'),
    '12те Сфери - Операционна Система за Душата'
  )
  assert.equal(plainTitle('✨ Любов ❤️'), 'Любов')
  assert.equal(plainTitle('40-те Правила | Любов'), '40-те Правила | Любов')
})

void test('the campaign name keeps the article even for a long title', () => {
  const name = letterName({ ...article, title: 'Дълго '.repeat(60) })
  assert.ok(name.length <= 120, String(name.length))
  assert.equal(letterSlug(name), 'inner-fire')
  assert.equal(letterSlug('Извор: Есе (за водата) (voda-2)'), 'voda-2')
  assert.equal(letterSlug('Свободно писмо'), null)
  assert.equal(letterSlug(null), null)
})

void test('editing the text keeps the picture where it was', () => {
  const letter = articleLetter(article, now)
  const text = letterText(letter)
  assert.deepEqual(withLetterText(letter, text), letter)

  const longer = withLetterText(letter, `${text}\n\n\n  Още един абзац. \n\n`)
  assert.deepEqual(longer.before, letter.before)
  assert.deepEqual(longer.after, [letter.after[0], 'Още един абзац.'])
  assert.deepEqual(withLetterText(letter, '').before, [])
})
