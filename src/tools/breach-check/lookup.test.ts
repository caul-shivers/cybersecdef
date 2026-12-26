import { afterEach, describe, expect, it, vi } from 'vitest'
import { countPassword, findBreaches, parseEmailReply } from './lookup'

// SHA-1 of "password" is 5BAA6 1E4C9B93F3F0682250B6CF8331B7EE68FD8.
const SUFFIX = '1E4C9B93F3F0682250B6CF8331B7EE68FD8'
const OTHER = '0018A45C4D1DEF81644B54AB7F969B88D65'

const answer = (body: string, status = 200) => {
  const fake = vi.fn(async (_url: string, _init?: RequestInit) => new Response(body, { status }))
  vi.stubGlobal('fetch', fake)
  return fake
}
afterEach(() => vi.unstubAllGlobals())

describe('countPassword', () => {
  it('finds the count and sends only the first 5 hash characters', async () => {
    const fake = answer(`${OTHER}:3\r\n${SUFFIX}:52256179\r\n`)
    expect(await countPassword('password')).toBe(52256179)
    expect(fake.mock.calls).toHaveLength(1)
    expect(fake.mock.calls[0][0]).toBe('https://api.pwnedpasswords.com/range/5BAA6')
    expect(JSON.stringify(fake.mock.calls)).not.toMatch(/1E4C9|"password"/)
  })

  it('treats a missing hash and a padding line as not found', async () => {
    answer(`${OTHER}:3`)
    expect(await countPassword('password')).toBe(0)
    answer(`${SUFFIX}:0`)
    expect(await countPassword('password')).toBe(0)
  })

  it.each([['', 200, 'service'], ['<html>', 200, 'service'], ['', 503, 'service'], ['', 429, 'limit']])(
    'reports %j with status %i as a problem, not as safe',
    async (body, status, problem) => {
      answer(body, status)
      await expect(countPassword('password')).rejects.toMatchObject({ problem })
    },
  )
})

const found = {
  ExposedBreaches: {
    breaches_details: [
      { breach: 'Old', domain: 'old.example', xposed_date: '2013', xposed_records: 10, xposed_data: 'Email addresses;Passwords', password_risk: 'plaintext', details: 'Old one.' },
      { breach: 'New', domain: 'new.example', xposed_date: '2021', xposed_records: 20, xposed_data: 'Names', password_risk: 'unknown', details: 'New one.' },
    ],
  },
  PastesSummary: { cnt: 2 },
}

describe('findBreaches', () => {
  it('lists breaches, newest first, and encodes the address', async () => {
    const fake = answer(JSON.stringify(found))
    const { breaches, pastes } = await findBreaches('a+b@x.example')
    expect(fake.mock.calls[0][0]).toBe('https://api.xposedornot.com/v1/breach-analytics?email=a%2Bb%40x.example')
    expect(breaches.map((b) => b.name)).toEqual(['New', 'Old'])
    expect(breaches[1]).toMatchObject({ exposed: ['Email addresses', 'Passwords'], passwords: 'Passwords were readable' })
    expect(breaches[0].passwords).toBeUndefined()
    expect(pastes).toBe(2)
  })

  it.each([
    [{ Error: 'Not found', email: null }],
    [{ ExposedBreaches: null, BreachMetrics: null, PastesSummary: { cnt: 0 } }],
  ])('reads %j as no breaches', (reply) => {
    expect(parseEmailReply(reply)).toEqual({ breaches: [], pastes: 0 })
  })

  it.each([
    ['{}', 200, 'service'],
    ['{"Error":"Invalid"}', 200, 'service'],
    ['<html>', 200, 'service'],
    ['<html>', 404, 'service'],
    ['', 502, 'service'],
    ['', 429, 'limit'],
  ])('reports %j with status %i as a problem, not as safe', async (body, status, problem) => {
    answer(body, status)
    await expect(findBreaches('a@x.example')).rejects.toMatchObject({ problem })
  })

  it('reports a failed connection', async () => {
    vi.stubGlobal('fetch', async () => { throw new TypeError('Failed to fetch') })
    await expect(findBreaches('a@x.example')).rejects.toMatchObject({ problem: 'offline' })
  })
})
