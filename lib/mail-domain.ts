import { Resolver } from 'node:dns/promises'

const missing = (error: unknown) =>
  ['ENOTFOUND', 'ENODATA'].includes(
    (error as NodeJS.ErrnoException)?.code ?? ''
  )

/**
 * Whether letters can reach a domain at all. Only a clear "no such mailbox host" says no; when DNS
 * itself is slow or silent, the address passes.
 */
export async function canReceiveMail(domain: string): Promise<boolean> {
  const dns = new Resolver({ timeout: 1500, tries: 1 })
  try {
    const hosts = await dns.resolveMx(domain)
    // A single empty host is how a domain says that it takes no mail.
    return hosts.some((host) => host.exchange && host.exchange !== '.')
  } catch (err) {
    if (!missing(err)) return true
  }
  try {
    // Without a mail host, mail goes to the address of the domain itself.
    await dns.resolve4(domain)
    return true
  } catch (err) {
    return !missing(err)
  }
}
