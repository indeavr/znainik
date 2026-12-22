import Image from 'next/image'

import { cardPicture } from '@/lib/oracle/oracle'

import styles from './oracle.module.css'

/** A painted card, or the back that all of them share. */
export function CardPicture({
  number,
  alt = '',
  sizes,
  priority,
  onReady
}: {
  number: number | 'back'
  alt?: string
  sizes: string
  priority?: boolean
  /** Called when there is something to show, or nothing more to wait for. */
  onReady?: () => void
}) {
  return (
    <Image
      className={styles.picture}
      src={cardPicture(number)}
      alt={alt}
      width={760}
      height={1266}
      sizes={sizes}
      priority={priority}
      onLoad={onReady}
      onError={onReady}
    />
  )
}
