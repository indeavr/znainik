import assert from 'node:assert/strict'
import { test } from 'node:test'

import { type Block, type ExtendedRecordMap } from 'notion-types'
import sharp from 'sharp'

import { type Article } from '../lib/get-articles'
import { getNotionBlockValue } from '../lib/get-notion-block-value'
import { mapImageUrl } from '../lib/map-image-url'
import { withEmojiPictures } from '../lib/notion-record-map'
import {
  comesAsItIs,
  coverSizes,
  lighterPictureUrl,
  textPictureSizes
} from '../lib/pictures'
import {
  measurePicture,
  withCoverRatios,
  withPreviewImages
} from '../lib/preview-images'

const PAGE = '20000000-0000-0000-0000-000000000000'
const PICTURE = '20000000-0000-0000-0000-000000000001'
const COLUMN = '20000000-0000-0000-0000-000000000002'

const address = (id: string, name = 'sun.png') =>
  `https://app.notion.com/image/attachment%3Aabc%3A${name}?table=block&id=${id}&cache=v2`

const block = (value: object) => ({ role: 'reader', value })
const page = (
  picture: object,
  column: object = {},
  rest: object = {}
): ExtendedRecordMap =>
  ({
    block: {
      [PAGE]: block({ id: PAGE, type: 'page', content: [COLUMN, PICTURE] }),
      [COLUMN]: block({ id: COLUMN, type: 'column', ...column }),
      [PICTURE]: block({
        id: PICTURE,
        type: 'image',
        parent_id: PAGE,
        properties: { source: [['attachment:abc:sun.png']] },
        ...picture
      })
    },
    ...rest
  }) as unknown as ExtendedRecordMap

void test('a cover is as wide as the screen, or wider when its sides are cut', () => {
  assert.equal(coverSizes(16 / 9), '(min-width: 1200px) 1200px, 110vw')
  assert.equal(coverSizes(), coverSizes(16 / 9))
  assert.equal(coverSizes(1), '(min-width: 1200px) 1200px, 100vw')
  assert.equal(coverSizes(3), '(min-width: 1200px) 1200px, 185vw')
})

const sizes = (picture: object, column?: object) =>
  textPictureSizes(address(PICTURE), page(picture, column))
const WHOLE_TEXT =
  '(min-width: 800px) and (max-resolution: 1dppx) 720px, (min-width: 800px) 960px, 100vw'

void test('a picture in the text asks for the width it is drawn at, and a third more', () => {
  assert.equal(sizes({}), WHOLE_TEXT)
  assert.equal(
    sizes({ format: { block_width: 360 } }),
    '(min-width: 800px) 480px, 100vw'
  )
  // Notion keeps the old width of a picture that was made as wide as the page.
  assert.equal(
    sizes({ format: { block_width: 360, block_page_width: true } }),
    WHOLE_TEXT
  )
  assert.equal(
    sizes({ parent_id: COLUMN }),
    '(min-width: 800px) 480px, 100vw',
    'half of the text, when the column does not say'
  )
  assert.equal(
    sizes(
      { parent_id: COLUMN, format: { block_width: 1200 } },
      { format: { column_ratio: 0.25 } }
    ),
    '(min-width: 800px) 240px, 100vw'
  )
})

void test('a picture that is not a block of the page takes the whole text', () => {
  assert.equal(
    textPictureSizes('https://example.com/a.jpg', page({})),
    WHOLE_TEXT
  )
  assert.equal(textPictureSizes(address('9'.repeat(32)), page({})), WHOLE_TEXT)
})

void test('moving pictures and drawings come as they are, the moving ones in the lighter copy', () => {
  const moving = address(PICTURE, 'planets.GIF')
  assert.ok(comesAsItIs(moving))
  assert.ok(comesAsItIs('https://app.notion.com/icons/sun_gray.svg'))
  assert.ok(!comesAsItIs(address(PICTURE)))
  assert.ok(!comesAsItIs(address(PICTURE, 'my.gif.png')))

  assert.equal(lighterPictureUrl(moving), `${moving}&width=1000`)
  assert.equal(lighterPictureUrl(address(PICTURE)), address(PICTURE))
  const elsewhere = 'https://example.com/planets.gif?x=1'
  assert.equal(lighterPictureUrl(elsewhere), elsewhere)
})

const icon = (recordMap: ExtendedRecordMap) =>
  getNotionBlockValue(recordMap.block[PICTURE])?.format?.page_icon

void test("an icon that is the workspace's own emoji gets the address of its picture", () => {
  const known = 'aaaaaaaa-0000-0000-0000-000000000001'
  const named = (id: string) =>
    page(
      { format: { page_icon: `notion://custom_emoji/space/${id}` } },
      undefined,
      {
        custom_emoji: {
          [known]: { value: { value: { id: known, url: 'https://s3/e.png' } } }
        }
      }
    )

  assert.equal(icon(withEmojiPictures(named(known))), 'https://s3/e.png')
  const unknown = named('bbbbbbbb-0000-0000-0000-000000000002')
  assert.equal(withEmojiPictures(unknown), unknown)
  const plain = page({ format: { page_icon: '🌞' } })
  assert.equal(withEmojiPictures(plain), plain)
})

/** Answers every download with the same picture and tells what was asked for. */
async function served<T>(
  body: Buffer,
  work: (asked: { url: string; range: string | null }[]) => Promise<T>
): Promise<T> {
  const real = globalThis.fetch
  const asked: { url: string; range: string | null }[] = []
  globalThis.fetch = async (input, init) => {
    const request = new Request(input, init)
    asked.push({ url: request.url, range: request.headers.get('range') })
    return new Response(new Uint8Array(body))
  }
  try {
    return await work(asked)
  } finally {
    globalThis.fetch = real
  }
}

const painting = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: '#c93' } }).jpeg()

void test('a picture is measured from the start of its file, its blur made from a small copy', async () => {
  const file = await painting(400, 200).toBuffer()
  await served(file, async (asked) => {
    const picture = await measurePicture(address(PICTURE))
    assert.equal(picture?.originalWidth, 400)
    assert.equal(picture?.originalHeight, 200)
    assert.match(picture!.dataURIBase64, /^data:image\/webp;base64,/)
    assert.deepEqual(asked, [
      { url: address(PICTURE), range: 'bytes=0-131071' },
      { url: `${address(PICTURE)}&width=64`, range: null }
    ])
  })
})

void test('a photograph kept on its side is measured as it is seen', async () => {
  const file = await painting(400, 200)
    .withMetadata({ orientation: 6 })
    .toBuffer()
  const picture = await served(file, () =>
    measurePicture('https://example.com/photo.jpg')
  )
  assert.equal(picture?.originalWidth, 200)
  assert.equal(picture?.originalHeight, 400)
})

void test('something that is not a picture leaves the page as it is', async () => {
  const picture = await served(Buffer.from('<html>'), () =>
    measurePicture('https://example.com/gone.jpg')
  )
  assert.equal(picture, undefined)
})

void test('each picture of a page is measured once, however many times the page is made', async () => {
  const file = await painting(300, 300).toBuffer()
  await served(file, async (asked) => {
    const first = await withPreviewImages(page({}))
    const sizes = Object.values(first.preview_images ?? {}).map((picture) => [
      picture?.originalWidth,
      picture?.originalHeight
    ])
    assert.ok(sizes.length > 0)
    assert.ok(sizes.every(([width, height]) => width === 300 && height === 300))

    const before = asked.length
    const second = await withPreviewImages(page({}))
    assert.deepEqual(second.preview_images, first.preview_images)
    assert.equal(asked.length, before)
  })
})

void test('a card learns the proportions of a cover from the page of its article', async () => {
  const source = 'https://example.com/wide.jpg'
  const cover = mapImageUrl(source, { id: PICTURE } as Block)
  const file = await painting(600, 200).toBuffer()
  await served(file, async () => {
    const articles = [{ cover }, { cover: null }] as Partial<Article>[]
    assert.deepEqual(await withCoverRatios(articles as Article[]), articles)

    await withPreviewImages(page({ format: { page_cover: source } }))
    assert.deepEqual(await withCoverRatios(articles as Article[]), [
      { cover, coverRatio: 3 },
      { cover: null }
    ])
  })
})
