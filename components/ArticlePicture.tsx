import type * as React from 'react'
import Image from 'next/image'
import { useState } from 'react'
import { useNotionContext } from 'react-notion-x'

import {
  comesAsItIs,
  coverSizes,
  lighterPictureUrl,
  textPictureSizes
} from '@/lib/pictures'

/** What react-notion-x tells about a picture; the size and the blur are missing until it is measured. */
interface NotionPictureProps {
  src: string
  alt?: string
  className?: string
  style?: React.CSSProperties
  width?: number | null
  height?: number | null
  blurDataURL?: string
  priority?: boolean
  onLoad?: React.ReactEventHandler<HTMLImageElement>
}

/** The icon above a title; those inside the text are smaller. */
const ICON_SIZE = '124px'

/**
 * The pictures in an article: its cover, those in the text and the small icons. The page says how
 * wide each one is drawn, and the browser takes the prepared size that its screen needs.
 */
export function ArticlePicture({
  src,
  alt = '',
  className,
  style,
  width,
  height,
  blurDataURL,
  priority,
  onLoad
}: NotionPictureProps) {
  const { recordMap } = useNotionContext()
  const [failed, setFailed] = useState(false)
  const ratio = width && height ? width / height : undefined

  return (
    <Image
      src={lighterPictureUrl(src)}
      alt={alt}
      className={className}
      style={style}
      // Without a size the place is only a guess, and is corrected when the picture comes.
      width={width ?? 1200}
      height={height ?? 800}
      sizes={
        className?.includes('notion-page-cover')
          ? coverSizes(ratio)
          : className?.includes('notion-page-icon')
            ? ICON_SIZE
            : textPictureSizes(src, recordMap)
      }
      quality={100}
      // A picture that cannot be prepared is still shown, straight from Notion.
      unoptimized={failed || comesAsItIs(src)}
      onError={() => setFailed(true)}
      placeholder={blurDataURL ? 'blur' : 'empty'}
      blurDataURL={blurDataURL}
      priority={priority}
      onLoad={onLoad}
    />
  )
}
