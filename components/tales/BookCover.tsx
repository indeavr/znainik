import cs from 'classnames'
import Image from 'next/image'

import type { TaleCover } from '@/lib/tale-showcase'

/**
 * A cover shown as a book: the art, a shaded spine and the page edges.
 * `sizes` should match the width the cover gets in the layout.
 */
export function BookCover({
  cover,
  sizes,
  priority = false,
  className
}: {
  cover: TaleCover
  sizes: string
  priority?: boolean
  className?: string
}) {
  return (
    <span
      className={cs('tl-book', className)}
      style={{ aspectRatio: `${cover.width} / ${cover.height}` }}
    >
      <Image
        className='tl-book-art'
        src={cover.src}
        sizes={sizes}
        width={cover.width}
        height={cover.height}
        quality={100}
        alt={cover.alt}
        priority={priority}
      />
      <span className='tl-book-spine' aria-hidden='true' />
      <span className='tl-book-pages' aria-hidden='true' />
    </span>
  )
}
