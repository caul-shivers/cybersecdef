import { ZxcvbnFactory, type MatchExtended } from '@zxcvbn-ts/core'
import * as common from '@zxcvbn-ts/language-common'
import * as en from '@zxcvbn-ts/language-en'

/** Published as examples of good passwords, so attackers try them first. Lowercase, as the matcher expects. */
const famousExamples = ['correcthorsebatterystaple', 'correct horse battery staple', 'correct-horse-battery-staple', 'tr0ub4dor&3']

const zxcvbn = new ZxcvbnFactory({
  translations: en.translations,
  graphs: common.adjacencyGraphs,
  dictionary: { ...common.dictionary, ...en.dictionary, famousExamples },
})

export type Level = 0 | 1 | 2 | 3 | 4

/**
 * Lowest log10(guesses) for each level above "Very weak". Stricter than zxcvbn's
 * own score, which gives full marks at 10^10 guesses. At 10,000 guesses a second
 * these are about 2 minutes, 3 hours, 4 months and 300 years.
 */
const thresholds = [6, 8, 11, 14]

/** Guesses per second for each kind of attack. */
export const attacks = [
  { name: 'Guessing on a login page', detail: '100 tries an hour, with lockouts', rate: 100 / 3600 },
  { name: 'Login page with no limits', detail: '10 tries a second', rate: 10 },
  { name: 'Stolen data, well protected', detail: 'Slow hash such as bcrypt, 10,000 tries a second', rate: 1e4 },
  { name: 'Stolen data, badly protected', detail: 'Fast hash such as MD5, 100 billion tries a second', rate: 1e11 },
]

export interface Part { text: string; label: string; known: boolean }
export interface Analysis {
  level: Level
  parts: Part[]
  times: { seconds: number; text: string }[]
  /** Rough number of random words that would lift this to the top level. */
  wordsToStrong: number
}

export function analyze(password: string, personal: string[] = []): Analysis {
  const words = personalWords(personal)
  const { guessesLog10: whole, sequence } = zxcvbn.check(password, words)
  // Assume the attacker already knows the personal details: only the rest counts.
  const rest = withoutWords(password, words)
  const guessesLog10 = rest === password ? whole : Math.min(whole, zxcvbn.check(rest).guessesLog10)
  const level = thresholds.filter((t) => guessesLog10 >= t).length as Level
  const parts = sequence.flatMap((m) => (m.pattern === 'bruteforce' ? splitUnknown(m.token, words) : [part(m)]))
  const covered = parts.reduce((n, p) => n + p.text.length, 0)
  if (covered < password.length) {
    parts.push({ text: password.slice(covered), label: 'Past the length checked', known: false })
  }
  return {
    level,
    parts,
    times: attacks.map(({ rate }) => {
      const seconds = 10 ** guessesLog10 / rate
      return { seconds, text: duration(seconds) }
    }),
    // A word picked at random from a list of 7,776 adds about 3.9; count it as 3.5.
    wordsToStrong: Math.max(0, Math.ceil((thresholds[3] - guessesLog10) / 3.5)),
  }
}

/** Removes personal words of three letters or more, longest first. */
function withoutWords(password: string, words: string[]): string {
  return words
    .filter((w) => w.length > 2)
    .sort((a, b) => b.length - a.length)
    .reduce((rest, w) => rest.replace(new RegExp(w.replace(/[^\p{L}\p{N}]/gu, '\\$&'), 'gi'), ''), password)
}

/** "jo@acme.com" should also catch "jo" and "acme". Single letters would match everywhere. */
export function personalWords(inputs: string[]): string[] {
  const words = inputs.flatMap((s) => [s.trim(), s.replace(/[^\p{L}\p{N}]/gu, ''), ...s.split(/[^\p{L}\p{N}]+/u)])
  return [...new Set(words.map((w) => w.toLowerCase()).filter((w) => w.length > 1))]
}

const part = (m: MatchExtended): Part => ({ text: m.token, ...describe(m) })

/**
 * The scorer sometimes lumps a known word in with the symbol next to it, as in
 * "maple-", and calls the whole thing unknown. Name the word so the label is true.
 */
function splitUnknown(token: string, words: string[]): Part[] {
  const [, before, core, after] = token.match(/^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/su)!
  const inner = core && core !== token ? zxcvbn.check(core, words).sequence : []
  if (inner.length !== 1 || inner[0].pattern === 'bruteforce') {
    return [{ text: token, label: 'No pattern found', known: false }]
  }
  const symbol = (text: string): Part[] => (text ? [{ text, label: 'Symbol', known: true }] : [])
  return [...symbol(before), part(inner[0]), ...symbol(after)]
}

function describe(m: MatchExtended): Omit<Part, 'text'> {
  const known = (label: string) => ({ label, known: true })
  const x = m as Record<string, any>
  switch (m.pattern) {
    case 'dictionary': {
      const list = String(x.dictionaryName)
      const kind = list.startsWith('userInputs') ? 'Your personal detail'
        : list.startsWith('famous') ? 'Famous example password'
        : list.startsWith('passwords') ? 'Common password'
        : /firstname|lastname/i.test(list) ? 'Name'
        : 'Common word'
      return known(kind + (x.reversed ? ', reversed' : x.l33t ? ', letters swapped' : ''))
    }
    case 'spatial': return known('Keyboard pattern')
    case 'repeat': return known('Repeated')
    case 'sequence': return known('Sequence')
    case 'wordSequence': return known('Common phrase')
    case 'date': return known('Date')
    case 'regex': return known('Year')
    case 'separator': return known('Symbol')
    default: return { label: 'No pattern found', known: false }
  }
}

export function duration(s: number): string {
  if (s < 1) return 'Instantly'
  const units: [number, string][] = [
    [31_557_600, 'year'], [2_629_800, 'month'], [86_400, 'day'], [3600, 'hour'], [60, 'minute'], [1, 'second'],
  ]
  const years = s / units[0][0]
  if (years >= 1e9) return 'Over a billion years'
  if (years >= 1e6) return `${Math.floor(years / 1e6)} million years`
  const [size, name] = units.find(([u]) => s >= u)!
  return plural(Math.floor(s / size), name)
}

const plural = (n: number, unit: string) => `${n.toLocaleString('en-US')} ${unit}${n === 1 ? '' : 's'}`
