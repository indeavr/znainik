import { type PreviewImage } from 'notion-types'

import { isEngagementPersisted, sql } from './engagement-db'
import { optionalWork } from './optional-work'

export type Pictures = Record<string, PreviewImage>

/** Without a database (local work) they are remembered as long as the process lives. */
const shared = globalThis as typeof globalThis & { znPictures?: Pictures }
const memory = (shared.znPictures ??= {})

const quietly = optionalWork('picture sizes')

let schemaReady: Promise<unknown> | null = null

async function ensureSchema() {
  schemaReady ??= sql`
    CREATE TABLE IF NOT EXISTS zn_pictures (
      address TEXT PRIMARY KEY,
      width INTEGER NOT NULL,
      height INTEGER NOT NULL,
      blur TEXT NOT NULL
    )
  `.catch(() => {
    // Pages made side by side cannot all create it. If it is missing, the next query says so.
    schemaReady = null
  })
  await schemaReady
}

/** What is already known of these pictures. */
export async function rememberedPictures(
  addresses: string[]
): Promise<Pictures> {
  if (!isEngagementPersisted) {
    return Object.fromEntries(
      addresses.flatMap((address) =>
        memory[address] ? [[address, memory[address]]] : []
      )
    )
  }
  const found = await quietly(async () => {
    await ensureSchema()
    const { rows } = await sql<{
      address: string
      width: number
      height: number
      blur: string
    }>`
      SELECT address, width, height, blur FROM zn_pictures
      WHERE address IN (
        SELECT jsonb_array_elements_text(${JSON.stringify(addresses)}::jsonb)
      )
    `
    return rows
  })
  return Object.fromEntries(
    (found ?? []).map(({ address, width, height, blur }) => [
      address,
      { originalWidth: width, originalHeight: height, dataURIBase64: blur }
    ])
  )
}

/** A picture never changes under its address, so one look at it is enough. */
export async function rememberPictures(pictures: Pictures): Promise<void> {
  if (Object.keys(pictures).length === 0) return
  if (!isEngagementPersisted) {
    Object.assign(memory, pictures)
    return
  }
  const rows = Object.entries(pictures).map(([address, picture]) => ({
    address,
    width: picture.originalWidth,
    height: picture.originalHeight,
    blur: picture.dataURIBase64
  }))
  await quietly(async () => {
    await ensureSchema()
    await sql`
      INSERT INTO zn_pictures (address, width, height, blur)
      SELECT address, width, height, blur
      FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb)
        AS row (address TEXT, width INTEGER, height INTEGER, blur TEXT)
      ON CONFLICT (address) DO NOTHING
    `
  })
}
