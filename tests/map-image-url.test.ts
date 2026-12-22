import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { Block } from 'notion-types'

import { mapImageUrl, permanentFileUrl } from '../lib/map-image-url'

void test('signed file links become permanent attachment addresses', () => {
  const signed =
    'https://file.notion.com/f/f/a4e2eff3-9fda-4c77-a752-c23e8306a35e/328e969c-e340-4523-ae44-6256346a01f0/generated-image-1781180389051.png?table=block&id=23247a99&spaceId=a4e2&expirationTimestamp=1794326&signature=abc'
  assert.equal(
    permanentFileUrl(signed),
    'attachment:328e969c-e340-4523-ae44-6256346a01f0:generated-image-1781180389051.png'
  )
})

void test('other images stay as they are', () => {
  for (const url of [
    'attachment:877fec9d-c96f-45c0-8b4e-4cb52b306dcc:ai.png',
    'https://www.notion.so/images/page-cover/hudsonRiverSchool_lakeGeorge.jpg',
    'https://images.unsplash.com/photo-1.jpg'
  ]) {
    assert.equal(permanentFileUrl(url), url)
  }
})

void test('an animated picture kept by Notion gets an address a browser can open', () => {
  const block = {
    id: '2b7d629f-9cd2-80dd-849d-d8b93bde469e',
    parent_table: 'block'
  } as Block
  const file = '3933a2ed-d3ff-4dd6-ac11-a12d80cb1665'
  const hosted = `https://app.notion.com/image/attachment%3A${file}%3Ajeko.gif?table=block&id=${block.id}&cache=v2`
  assert.equal(mapImageUrl(`attachment:${file}:jeko.gif`, block), hosted)
  assert.equal(
    mapImageUrl(
      `https://file.notion.com/f/f/a4e2eff3-9fda-4c77-a752-c23e8306a35e/${file}/jeko.gif?table=block&signature=abc`,
      block
    ),
    hosted
  )
  // The other pictures of the same page look the same way, and a GIF from elsewhere stays.
  assert.equal(
    mapImageUrl(`attachment:${file}:jeko.png`, block),
    hosted.replace('.gif', '.png')
  )
  const elsewhere = 'https://media.giphy.com/media/abc/giphy.gif'
  assert.equal(mapImageUrl(elsewhere, block), elsewhere)
})
