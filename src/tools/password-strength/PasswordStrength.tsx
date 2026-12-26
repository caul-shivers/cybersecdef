import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { Shell } from '../../app/Shell'
import type { Analysis } from './engine'
import tool from './tool'

type Engine = typeof import('./engine')

const EXAMPLE = 'Summer2026!'
const levels = [
  { name: 'Very weak', text: 'This would be among the first guesses.' },
  { name: 'Weak', text: 'Guessing software would get this quickly.' },
  { name: 'Fair', text: 'Slows an attacker down, but not for long.' },
  { name: 'Good', text: 'Holds up well if the site stores it properly.' },
  { name: 'Strong', text: 'Not realistic to guess if the site stores it properly.' },
]

export function PasswordStrength() {
  const [engine, setEngine] = useState<Engine>()
  const [failed, setFailed] = useState(false)
  const [password, setPassword] = useState('')
  const [shown, setShown] = useState(false)
  const [personal, setPersonal] = useState({ name: '', email: '', other: '' })

  // The word lists are large, so the page appears first and they load after it.
  useEffect(() => {
    import('./engine').then(setEngine, () => setFailed(true))
  }, [])

  const isExample = password === ''
  const subject = useDeferredValue(password || EXAMPLE)
  const details = useDeferredValue(personal)
  const result = useMemo(() => engine?.analyze(subject, Object.values(details)), [engine, subject, details])
  const reveal = shown || isExample

  return (
    <Shell current={tool}>
      <div className="stage" data-level={result?.level}>
        <div className="wrap">
          <main>
            <h1>How strong is your password?</h1>
            <div className="entry">
              <input
                id="password"
                type={shown ? 'text' : 'password'}
                aria-label="Password to check"
                aria-describedby="privacy"
                placeholder="Type a password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
              />
              <button type="button" aria-pressed={shown} onClick={() => setShown(!shown)}>
                {shown ? 'Hide' : 'Show'}
              </button>
              <button type="button" disabled={isExample} onClick={() => setPassword('')}>
                Clear
              </button>
            </div>
            <p id="privacy">Checked on this device. Your password is never sent or saved.</p>
            {failed && <p role="alert">The word lists did not load. Reload the page to try again.</p>}
            {!result && !failed && <p>Loading the word lists…</p>}
            {result && <Verdict result={result} reveal={reveal} isExample={isExample} />}
          </main>
        </div>
      </div>

      {result && engine && (
        <div className="lower">
          <div className="wrap columns">
            <section>
              <h2>Time to guess it, at least</h2>
              <dl>
                {engine.attacks.map((a, i) => (
                  <div className="attack" key={a.name}>
                    <dt>
                      {a.name}
                      <small>{a.detail}</small>
                    </dt>
                    <dd>{result.times[i].text}</dd>
                    <div className="bar" aria-hidden="true">
                      <i style={{ width: `${barWidth(result.times[i].seconds)}%` }} />
                    </div>
                  </div>
                ))}
              </dl>
              <p className="note">
                Estimates are cautious: a truly random password can take far longer. Bars run from one second to 1,000
                years, each step ten times the last.
              </p>
            </section>
            <section>
              <h2>How to improve it</h2>
              <Advice result={result} />
              <h2>Does it include personal details?</h2>
              <p>Attackers try these first. Add yours and they count against the password.</p>
              <div className="fields">
                {(
                  [
                    ['name', 'Name'],
                    ['email', 'Email'],
                    ['other', 'Pet, team, company or birthplace'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} htmlFor={`personal-${key}`}>
                    {label}
                    <input
                      id={`personal-${key}`}
                      value={personal[key]}
                      onChange={(e) => setPersonal({ ...personal, [key]: e.target.value })}
                      autoComplete="off"
                      spellCheck={false}
                    />
                  </label>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}
    </Shell>
  )
}

function Verdict({ result, reveal, isExample }: { result: Analysis; reveal: boolean; isExample: boolean }) {
  const { name, text } = levels[result.level]
  return (
    <>
      <div className="verdict" aria-live="polite">
        <p className="level">{name}</p>
        <p>
          {isExample && <strong>Showing an example: {EXAMPLE}<br /></strong>}
          {text}
        </p>
      </div>
      <div className="meter" aria-hidden="true">
        {levels.map((l, i) => (
          <i key={l.name} data-on={i <= result.level || undefined} />
        ))}
      </div>
      <h2>What an attacker sees</h2>
      <ul className="parts">
        {result.parts.map((p, i) => (
          <li key={i} data-known={p.known || undefined}>
            <span className="token">{reveal ? p.text : '•'.repeat([...p.text].length)}</span>
            <span>{p.label}</span>
          </li>
        ))}
      </ul>
    </>
  )
}

function Advice({ result }: { result: Analysis }) {
  const labels = result.parts.map((p) => p.label).join()
  const tips: string[] = []
  if (result.level < 4) {
    if (/Famous|Common password/.test(labels)) tips.push('Drop the common password. Lists of these are tried before anything else.')
    if (/personal/.test(labels)) tips.push('Take out your personal details.')
    if (/swapped|reversed/.test(labels)) tips.push('Swapping letters for symbols or reversing a word adds very little.')
    if (/Date|Year/.test(labels)) tips.push('Take out the date or year. There are few to try.')
    if (/Keyboard|Repeated|Sequence/.test(labels)) tips.push('Avoid keyboard runs, repeats and sequences.')
    const n = result.wordsToStrong
    if (n > 0) tips.push(`Add about ${n} more random, unrelated ${n === 1 ? 'word' : 'words'} to reach Strong.`)
  }
  return (
    <ul className="tips">
      {tips.map((t) => (
        <li key={t}>{t}</li>
      ))}
      <li>
        Use it on one site only. A strong password can still leak: <a href="./breach-check.html">check it for breaches</a>.
      </li>
    </ul>
  )
}

/** Log scale from 1 second to 1,000 years. */
const barWidth = (seconds: number) => Math.min(100, Math.max(0, (Math.log10(seconds) / Math.log10(3.156e10)) * 100))
