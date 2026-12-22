import * as React from 'react'

import { boldParts, readingBlocks } from '@/lib/oracle/reading-text'

/** The text of a reading under its heading. */
export function ReadingText({ text }: { text: string }) {
  return readingBlocks(text).map((block, place) => {
    switch (block.kind) {
      case 'heading':
        return <h3 key={place}>{block.text}</h3>
      case 'quote':
        return (
          <blockquote key={place}>
            <Bold text={block.text} />
          </blockquote>
        )
      case 'list':
      case 'steps': {
        const List = block.kind === 'list' ? 'ul' : 'ol'
        return (
          <List key={place}>
            {block.items.map((item) => (
              <li key={item}>
                <Bold text={item} />
              </li>
            ))}
          </List>
        )
      }
      default:
        return (
          <p key={place}>
            <Bold text={block.text} />
          </p>
        )
    }
  })
}

function Bold({ text }: { text: string }) {
  return boldParts(text).map((part, place) =>
    place % 2 ? (
      <strong key={place}>{part}</strong>
    ) : (
      <React.Fragment key={place}>{part}</React.Fragment>
    )
  )
}
