import ky from 'ky'
import lqip from 'lqip-modern'
import { type ExtendedRecordMap, type PreviewImage } from 'notion-types'
import { getPageImageUrls, normalizeUrl } from 'notion-utils'
import pMap from 'p-map'
import sharp from 'sharp'

import {
  defaultPageCover,
  defaultPageIcon,
  isPreviewImageSupportEnabled
} from './config'
import { mapImageUrl } from './map-image-url'
import {
  type Pictures,
  rememberedPictures,
  rememberPictures
} from './picture-store'
import { NOTION_IMAGE_HOST } from './pictures'

/** Enough of a file to read how big the picture in it is. */
const START = { Range: 'bytes=0-131071' }
/** New pictures that are not measured by then wait for the next time the page is made. */
const BUDGET_MS = 10_000

/**
 * The page with the size and a small blur of each of its pictures. They keep the place of a picture
 * until it comes, so the text does not jump.
 */
export async function withPreviewImages(
  recordMap: ExtendedRecordMap
): Promise<ExtendedRecordMap> {
  if (!isPreviewImageSupportEnabled) return recordMap
  const urls = new Map(
    getPageImageUrls(recordMap, { mapImageUrl })
      .concat([defaultPageIcon, defaultPageCover].filter(Boolean))
      .filter((url) => /^https?:\/\//.test(url))
      .map((url) => [normalizeUrl(url), url])
  )
  const known = await rememberedPictures([...urls.keys()])
  const measured: Pictures = {}
  const deadline = Date.now() + BUDGET_MS
  await pMap(
    urls,
    async ([address, url]) => {
      if (known[address] || Date.now() > deadline) return
      const picture = await measurePicture(url)
      if (picture) measured[address] = picture
    },
    { concurrency: 6 }
  )
  await rememberPictures(measured)
  return { ...recordMap, preview_images: { ...known, ...measured } }
}

export async function measurePicture(
  url: string
): Promise<PreviewImage | undefined> {
  // Notion has small copies of its own pictures; for the blur one of them is plenty.
  const small = url.startsWith(`${NOTION_IMAGE_HOST}image/`)
    ? `${url}&width=64`
    : url
  try {
    const [start, copy] = await Promise.all([
      download(url, START),
      download(small)
    ])
    const { metadata } = await lqip(copy)
    // The copy has the same proportions, if the start of the file does not tell.
    const size = await sizeOf(start).catch(() => ({
      width: metadata.originalWidth,
      height: metadata.originalHeight
    }))
    return {
      originalWidth: size.width,
      originalHeight: size.height,
      dataURIBase64: metadata.dataURIBase64
    }
  } catch (err: any) {
    console.warn(
      'failed to measure a picture',
      new URL(url).hostname,
      err.response?.status ?? err.name
    )
  }
}

/** As it is seen: a photograph may be kept lying on its side (EXIF 5 to 8). */
async function sizeOf(
  file: Buffer
): Promise<{ width: number; height: number }> {
  const { width, height, orientation = 1 } = await sharp(file).metadata()
  if (!width || !height) throw new Error('no size')
  return orientation >= 5 ? { width: height, height: width } : { width, height }
}

async function download(
  url: string,
  headers?: Record<string, string>
): Promise<Buffer> {
  return Buffer.from(
    await ky(url, { headers, timeout: 4000, retry: 1 }).arrayBuffer()
  )
}
