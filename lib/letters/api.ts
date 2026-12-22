import { AuthError, gcApiUrl } from '../auth'

const UNAVAILABLE = 'Пощата на Азайра не отговаря. Опитай пак след малко.'

/**
 * One call to the letters part of the Azaira API. Unlike the rest of it, these endpoints answer
 * with the object itself, and say in Bulgarian what is wrong with a request.
 */
export async function lettersRequest<T>(
  path: string,
  {
    method = 'GET',
    token,
    body,
    timeout = 12_000
  }: {
    method?: 'GET' | 'POST' | 'PUT'
    token?: string
    body?: unknown
    timeout?: number
  } = {}
): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${gcApiUrl}${path}`, {
      method,
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(timeout),
      headers: {
        Accept: 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' })
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    })
  } catch {
    throw new AuthError(503, UNAVAILABLE)
  }

  const result = (await response.json().catch(() => null)) as {
    message?: unknown
  } | null
  if (response.ok && result) return result as T

  const { status } = response
  if (status === 401) throw new AuthError(401, 'Влез отново в профила си.')
  if (status === 429) {
    throw new AuthError(429, 'Твърде много опити. Изчакай малко.')
  }
  const said = typeof result?.message === 'string' ? result.message : ''
  if (
    [400, 403, 404, 409].includes(status) &&
    /\p{Script=Cyrillic}/u.test(said)
  ) {
    throw new AuthError(status, said)
  }
  throw new AuthError(
    status === 403 ? 403 : 503,
    status === 403 ? 'Този профил няма достъп.' : UNAVAILABLE
  )
}
