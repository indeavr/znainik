import cs from 'classnames'

import { brand } from '@/lib/brand'

import sign from './logo/sign.png'
import symbol from './logo/symbol.png'

const LOGOS = {
  header: { ...symbol, className: 'zn-brand-logo-symbol' },
  wordmark: { ...sign, className: 'zn-brand-logo-wordmark' }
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
