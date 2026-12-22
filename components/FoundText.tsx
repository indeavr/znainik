import * as React from 'react'

import { type MarkedText, type SearchMatch } from '@/lib/search/search'

/** An article found by its text opens at the heading where the text is. */
export const articlePath = (slug: string, match?: SearchMatch) =>
  `/${slug}${match?.section ? `#${match.section.id}` : ''}`

/** Where in the article the words are, with the words marked. */
export function FoundText({ match }: { match: SearchMatch }) {
  return (
    <>
      {match.section && (
        <span className='zn-found-section'>
          <Marked text={match.section.title} />
        </span>
      )}
      {match.excerpt && <Marked text={match.excerpt} />}
    </>
  )
}

function Marked({ text }: { text: MarkedText }) {
  return text.map((part, place) =>
    place % 2 ? (
      <mark key={place}>{part}</mark>
    ) : (
      <React.Fragment key={place}>{part}</React.Fragment>
    )
  )
}
