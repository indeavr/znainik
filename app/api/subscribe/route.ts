import {
  AuthError,
  authErrorResponse,
  privateJson,
  readAuthBody,
  requireSameOrigin
} from '@/lib/auth'
import { cleanEmail, emailProblem } from '@/lib/email-address'
import { lettersRequest } from '@/lib/letters/api'
import { canReceiveMail } from '@/lib/mail-domain'
import { clientKey, createRateLimit } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'

/** A whole room may sign up from one Wi-Fi; a script would try far more. */
const mayTry = createRateLimit(20, 10 * 60_000)

const SLUG = /^[a-z0-9-]{1,100}$/

/**
 * POST /api/subscribe { email, page } — the new articles by email. The address joins the one list
 * of Azaira, whose API keeps it, adds it to Resend and sends the welcome letter.
 */
export async function POST(req: Request) {
  try {
    requireSameOrigin(req)
    const body = await readAuthBody(req)
    if (body.leaveEmpty) {
      // People never see this field; if a browser filled it, they still learn what happened.
      throw new AuthError(
        400,
        'Нещо попречи. Презареди страницата и опитай пак.'
      )
    }

    const email = cleanEmail(body.email)
    if (!email) {
      throw new AuthError(
        400,
        emailProblem(typeof body.email === 'string' ? body.email : '') ??
          'Провери имейла.'
      )
    }
    if (!mayTry(clientKey(req))) {
      throw new AuthError(429, 'Твърде много опити. Изчакай малко.')
    }

    const domain = email.split('@')[1]!
    if (!(await canReceiveMail(domain))) {
      throw new AuthError(
        400,
        `На „${domain}“ не се получава поща. Провери дали е изписано вярно.`
      )
    }

    const page = typeof body.page === 'string' ? body.page : ''
    await lettersRequest('/email/izvor-letters', {
      method: 'POST',
      body: { email, source: SLUG.test(page) ? `izvor:${page}` : 'izvor' }
    })
    return privateJson({ ok: true })
  } catch (err) {
    if (!(err instanceof AuthError)) console.error('api/subscribe error', err)
    return authErrorResponse(err)
  }
}
