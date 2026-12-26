import cs from 'classnames'

import { brand } from '@/lib/brand'

import izvor from './logo/izvor.svg'
import azaira from './logo/sign.png'

const LOGOS = {
  header: { ...izvor, className: 'zn-brand-logo-symbol' },
  wordmark: { ...azaira, className: 'zn-brand-logo-wordmark' }
}

export function BrandLogo({
  variant = 'header',
  className,
  priority
}: {
  variant?: keyof typeof LOGOS
  className?: string
  /** Set on above-the-fold marks (header). */
  priority?: boolean
}) {
  const { src, width, height, className: sizeClass } = LOGOS[variant]

  return (
    <img
      src={src}
      alt={brand.alt}
      width={width}
      height={height}
      className={cs(sizeClass, className)}
      decoding='async'
      fetchPriority={priority ? 'high' : undefined}
    />
  )
}
