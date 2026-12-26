/**
 * The two breach services. Anything unexpected throws: a reply this code can't
 * read must never be shown as "no breaches".
 */

export type Problem = 'offline' | 'limit' | 'service'

export class LookupError extends Error {
  constructor(readonly problem: Problem) {
    super(problem)
  }
}

export interface Breach {
  name: string
  domain: string
  year: string
  records: number
  exposed: string[]
  details: string
  /** How the site stored passwords, if the service says. */
  passwords?: string
}

export interface EmailResult {
  breaches: Breach[]
  /** Text dumps posted publicly that contain the address. */
  pastes: number
}

async function get(url: string, headers?: HeadersInit): Promise<Response> {
  try {
    return await fetch(url, {
      headers,
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(15_000),
    })
  } catch {
    throw new LookupError('offline')
  }
}

/**
 * How many times a password appears in Pwned Passwords. Only the first 5 of 40
 * hash characters are sent; the service returns every hash that starts with
 * them and the match is made here. Padding hides the size of the reply.
 */
export async function countPassword(password: string): Promise<number> {
  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(password))
  const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase()

  const reply = await get(`https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`, { 'Add-Padding': 'true' })
  if (reply.status === 429) throw new LookupError('limit')
  if (!reply.ok) throw new LookupError('service')

  const lines = (await body(reply.text())).trim().split(/\r?\n/)
  if (!lines.every((l) => /^[0-9A-F]{35}:\d+$/i.test(l))) throw new LookupError('service')
  const match = lines.find((l) => l.slice(0, 35).toUpperCase() === hash.slice(5))
  return match ? Number(match.slice(36)) : 0 // padding lines have a count of 0
}

export async function findBreaches(email: string): Promise<EmailResult> {
  const reply = await get(`https://api.xposedornot.com/v1/breach-analytics?email=${encodeURIComponent(email)}`)
  if (reply.status === 429) throw new LookupError('limit')
  if (!reply.ok && reply.status !== 404) throw new LookupError('service')
  return parseEmailReply(await body(reply.json()))
}

/** The connection can also drop, or the text be malformed, while the body is read. */
const body = <T>(read: Promise<T>): Promise<T> =>
  read.catch((e) => {
    throw new LookupError(e instanceof SyntaxError ? 'service' : 'offline')
  })

const passwordStorage: Record<string, string> = {
  plaintext: 'Passwords were readable',
  easytocrack: 'Passwords were easy to crack',
  hardtocrack: 'Passwords were hard to crack',
}

export function parseEmailReply(data: any): EmailResult {
  if (data?.Error === 'Not found') return { breaches: [], pastes: 0 }
  // When nothing is found the section is there, but null or empty.
  if (!data || typeof data !== 'object' || !('ExposedBreaches' in data)) throw new LookupError('service')
  const list = data.ExposedBreaches?.breaches_details ?? []
  if (!Array.isArray(list)) throw new LookupError('service')

  return {
    breaches: list
      .map((b): Breach => ({
        name: String(b.breach ?? 'Unnamed breach'),
        domain: String(b.domain ?? ''),
        year: String(b.xposed_date ?? '').match(/\d{4}/)?.[0] ?? '',
        records: Number(b.xposed_records) || 0,
        exposed: String(b.xposed_data ?? '').split(';').map((s) => s.trim()).filter(Boolean),
        details: plainText(String(b.details ?? '')),
        passwords: passwordStorage[String(b.password_risk).toLowerCase()],
      }))
      .sort((a, b) => b.year.localeCompare(a.year)),
    pastes: Number(data.PastesSummary?.cnt) || 0,
  }
}

/** Descriptions can contain links and other markup. DOMParser never runs it. */
const plainText = (html: string) =>
  html.includes('<') || html.includes('&')
    ? (new DOMParser().parseFromString(html, 'text/html').body.textContent ?? '').trim()
    : html.trim()
