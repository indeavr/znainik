import { loadArticles } from '@/lib/article-catalog'
import {
  AuthError,
  authErrorResponse,
  privateJson,
  readAuthBody,
  requestToken,
  requireSameOrigin
} from '@/lib/auth'
import { lettersRequest } from '@/lib/letters/api'
import {
  type ArticleLetter,
  articleLetter,
  type LetterDraft,
  letterName,
  letterSlug
} from '@/lib/letters/article-letter'

export const dynamic = 'force-dynamic'
/** Building the list reads the consent of everyone in Resend. */
export const maxDuration = 60

type RouteContext = { params: Promise<{ path?: string[] }> }

/** Everyone who agreed to letters: accounts, and the contacts in Resend from the site's forms. */
const AUDIENCE = {
  kind: 'marketing',
  sources: [{ type: 'all_registered' }, { type: 'resend_leads' }]
}

interface Campaign {
  id: string
  name: string
  subject: string
  status: ArticleLetter['status']
  counts: Record<string, number>
  total: number
  opened: number
  clicked: number
  createdAt: string
  approvedAt: string | null
}

async function listLetters(token: string): Promise<ArticleLetter[]> {
  const campaigns = await lettersRequest<Campaign[]>('/email-campaigns', {
    token,
    timeout: 30_000
  })
  return campaigns.flatMap((campaign) => {
    const slug = letterSlug(campaign.name)
    if (!slug) return []
    return {
      id: campaign.id,
      slug,
      status: campaign.status,
      subject: campaign.subject,
      total: campaign.total,
      sent: campaign.counts.SENT ?? 0,
      failed: campaign.counts.FAILED ?? 0,
      opened: campaign.opened,
      clicked: campaign.clicked,
      at: campaign.approvedAt ?? campaign.createdAt
    }
  })
}

/**
 * The article's own draft: the one already started, else a new one written from the article.
 * `fresh` writes the started one anew.
 */
async function openDraft(token: string, slug: string, fresh: boolean) {
  const article = (await loadArticles()).find((item) => item.slug === slug)
  if (!article) throw new AuthError(404, 'Няма такава публикувана статия.')

  const started = (await listLetters(token)).find(
    (letter) => letter.slug === slug && letter.status === 'DRAFT'
  )
  if (started && !fresh) {
    const saved = await lettersRequest<{ draft: LetterDraft; edited: boolean }>(
      `/email-campaigns/${started.id}/draft`,
      { token }
    )
    if (saved.edited) return { id: started.id, draft: saved.draft }
  }

  const { id } =
    started ??
    (await lettersRequest<{ id: string }>('/email-campaigns', {
      method: 'POST',
      token,
      body: {
        template: 'svobodno-pismo',
        name: letterName(article),
        kind: AUDIENCE.kind,
        sources: []
      }
    }))
  const { draft } = await lettersRequest<{ draft: LetterDraft }>(
    `/email-campaigns/${id}/draft`,
    { method: 'PUT', token, body: { draft: articleLetter(article) } }
  )
  return { id, draft }
}

/**
 * What an admin can do with a letter. Who is an admin is decided by the Azaira API on every call,
 * and what it returns about the people on the list stays here.
 */
const actions: Record<
  string,
  (
    campaign: string,
    token: string,
    body: Record<string, unknown>
  ) => Promise<unknown>
> = {
  async preview(campaign, token, { draft }) {
    const { subject, html } = await lettersRequest<{
      subject: string
      html: string
    }>(`${campaign}/preview`, { method: 'POST', token, body: { draft } })
    return { subject, html }
  },
  async save(campaign, token, { draft }) {
    await lettersRequest(`${campaign}/draft`, {
      method: 'PUT',
      token,
      body: { draft }
    })
    return { ok: true }
  },
  async test(campaign, token) {
    const { success } = await lettersRequest<{ success: boolean }>(
      `${campaign}/test`,
      { method: 'POST', token, body: {}, timeout: 20_000 }
    )
    if (!success) throw new AuthError(503, 'Пробата не тръгна. Опитай пак.')
    return { ok: true }
  },
  async list(campaign, token) {
    const { total } = await lettersRequest<{ total: number }>(
      `${campaign}/audience`,
      { method: 'PUT', token, body: AUDIENCE, timeout: 55_000 }
    ).catch((err: unknown) => {
      // The reading goes on over there, so the next try starts from what is already read.
      throw err instanceof AuthError && err.status === 503
        ? new AuthError(503, 'Списъкът още се събира. Опитай пак след минута.')
        : err
    })
    return { total }
  },
  async send(campaign, token, { confirm }) {
    await lettersRequest(`${campaign}/approve`, {
      method: 'POST',
      token,
      body: { confirm }
    })
    return { ok: true }
  },
  async stop(campaign, token) {
    await lettersRequest(`${campaign}/cancel`, {
      method: 'POST',
      token,
      body: {}
    })
    return { ok: true }
  }
}

function adminToken(req: Request): string {
  const token = requestToken(req)
  if (!token) throw new AuthError(401, 'Влез в профила си.')
  return token
}

/** GET /api/letters — the letters about articles; /api/letters/audience — how many would get one. */
export async function GET(req: Request, ctx: RouteContext) {
  try {
    const token = adminToken(req)
    const path = ((await ctx.params).path ?? []).join('/')
    if (path === '') return privateJson({ letters: await listLetters(token) })
    if (path === 'audience') {
      const { total, pending } = await lettersRequest<{
        total: number
        pending: number
      }>('/email-campaigns/estimate', {
        method: 'POST',
        token,
        body: AUDIENCE,
        timeout: 30_000
      })
      return privateJson({ total, exact: pending === 0 })
    }
    return privateJson({ error: 'not found' }, 404)
  } catch (err) {
    return authErrorResponse(err)
  }
}

/** POST /api/letters { slug } — the draft for an article; /api/letters/<id>/<action>. */
export async function POST(req: Request, ctx: RouteContext) {
  try {
    requireSameOrigin(req)
    const token = adminToken(req)
    const body = await readAuthBody(req, 64_000)
    const [id, action, ...rest] = (await ctx.params).path ?? []
    if (!id) {
      return privateJson(
        await openDraft(
          token,
          typeof body.slug === 'string' ? body.slug : '',
          body.fresh === true
        )
      )
    }
    const run = action && !rest.length ? actions[action] : undefined
    if (!run || !/^[\w-]{8,64}$/.test(id)) {
      return privateJson({ error: 'not found' }, 404)
    }
    return privateJson(await run(`/email-campaigns/${id}`, token, body))
  } catch (err) {
    return authErrorResponse(err)
  }
}
