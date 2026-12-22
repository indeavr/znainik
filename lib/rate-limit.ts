/**
 * Counts calls per key in this server's own memory: enough to slow a script down, with no store
 * to read before every request.
 */
export function createRateLimit(limit: number, windowMs: number) {
  const seen = new Map<string, { count: number; resetAt: number }>()

  return (key: string, now = Date.now()): boolean => {
    const entry = seen.get(key)
    if (!entry || entry.resetAt <= now) {
      if (seen.size >= 5000) seen.clear()
      seen.set(key, { count: 1, resetAt: now + windowMs })
      return true
    }
    entry.count++
    return entry.count <= limit
  }
}

/** The reader's address as our own host saw it; the forwarded list can start with a made-up one. */
export function clientKey(req: Request): string {
  return (
    req.headers.get('x-real-ip') ??
    req.headers.get('x-forwarded-for')?.split(',').pop()?.trim() ??
    'unknown'
  )
}
