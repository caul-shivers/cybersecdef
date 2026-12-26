import { describe, expect, it } from 'vitest'
import { analyze, duration, personalWords } from './engine'

describe('analyze', () => {
  it.each([
    ['password', 0],
    ['qwertyuiop', 0],
    ['P@ssw0rd123', 0],
    ['correct horse battery staple', 0],
    ['Tr0ub4dor&3', 0],
    ['Summer2026!', 1],
    ['maple-cactus-violin-orbit', 4],
    ['kV9#tq!Lz2@wPx', 4],
  ])('rates %s as level %i', (password, level) => {
    expect(analyze(password).level).toBe(level)
  })

  it.each(['Summer2026!', 'pässwörd😀x', 'a b  c', 'x'.repeat(300), 'aB3$'.repeat(80)])(
    'splits %s into parts that add up to the whole password',
    (password) => {
      expect(analyze(password).parts.map((p) => p.text).join('')).toBe(password)
    },
  )

  it('names words the scorer lumps in with a symbol', () => {
    expect(analyze('Summer2026!').parts.map((p) => p.label)).toEqual(['Common word', 'Year', 'Symbol'])
    expect(analyze('maple-cactus-violin-orbit').parts.every((p) => p.known)).toBe(true)
  })

  it('counts personal details against the password', () => {
    const plain = analyze('zorblatt7741xq')
    const personal = analyze('zorblatt7741xq', ['', 'sam@zorblatt.example'])
    expect(personal.times[2].seconds).toBeLessThan(plain.times[2].seconds)
    expect(analyze('Brian-P@ssw0rd-qwerty', ['Brian']).times[2].seconds).toBeLessThan(
      analyze('Brian-P@ssw0rd-qwerty').times[2].seconds,
    )
    expect(analyze('a.b+c@x.io', ['a.b+c@x.io']).level).toBe(0)
    expect(personal.parts[0].label).toBe('Your personal detail')
  })
})

it('splits personal details into words', () => {
  expect(personalWords(['Jo Li', ' jo@acme.com ', ''])).toEqual(['jo li', 'joli', 'jo', 'li', 'jo@acme.com', 'joacmecom', 'acme', 'com'])
})

it('formats durations', () => {
  expect([0.2, 1, 90, 7200, 3.2e7, 3.2e13, 1e30].map(duration)).toEqual([
    'Instantly', '1 second', '1 minute', '2 hours', '1 year', '1 million years', 'Over a billion years',
  ])
})
