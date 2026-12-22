/** The admin page's calls to our own /api/letters: a body makes it a POST. */
export async function lettersCall<T = { ok: true }>(
  path = '',
  body?: unknown
): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api/letters${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      cache: 'no-store',
      ...(body === undefined
        ? {}
        : {
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
          })
    })
  } catch {
    throw new Error('Няма връзка. Провери интернета и опитай пак.')
  }
  const result = (await response.json().catch(() => null)) as
    | (T & { error?: string })
    | null
  if (!response.ok || !result) {
    throw new Error(result?.error || 'Нещо се обърка. Опитай пак.')
  }
  return result
}

export const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : 'Нещо се обърка. Опитай пак.'
