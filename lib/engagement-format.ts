/**
 * Bulgarian wording for the like and view counts at the end of an article.
 * A number that ends in „един/едно“ takes the singular: „21 преглед“, „101 харесване“.
 */
function takesSingular(count: number): boolean {
  const n = Math.abs(Math.trunc(count))
  return n % 10 === 1 && n % 100 !== 11
}

function formatWhole(count: number): string {
  return Math.trunc(count).toLocaleString('bg-BG')
}

export function formatViewCount(views: number): string {
  return `${formatWhole(views)} ${takesSingular(views) ? 'преглед' : 'прегледа'}`
}

export function formatLikeCount(likes: number): string {
  return `${formatWhole(likes)} ${takesSingular(likes) ? 'харесване' : 'харесвания'}`
}

/** Short form for the heart button: 980, „1,2 хил.“, „15 хил.“ */
export function formatCompactCount(count: number): string {
  return new Intl.NumberFormat('bg-BG', {
    notation: 'compact',
    maximumFractionDigits: count >= 10_000 ? 0 : 1
  }).format(Math.trunc(count))
}
