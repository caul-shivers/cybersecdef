import { useRef, useState, type FormEvent } from 'react'
import { Shell } from '../../app/Shell'
import { countPassword, findBreaches, LookupError, type Breach, type EmailResult, type Problem } from './lookup'
import tool from './tool'

type State<T> = { is: 'idle' | 'busy' } | { is: 'done'; result: T } | { is: 'failed'; problem: Problem }

/** One lookup at a time. Editing the field drops the old answer, including one still on its way. */
function useLookup<T>(find: (value: string) => Promise<T>) {
  const [value, setValue] = useState('')
  const [state, setState] = useState<State<T>>({ is: 'idle' })
  const latest = useRef(0)

  function change(next: string) {
    latest.current++
    setValue(next)
    setState({ is: 'idle' })
  }
  async function submit(e: FormEvent) {
    e.preventDefault()
    const id = ++latest.current
    setState({ is: 'busy' })
    let next: State<T>
    try {
      next = { is: 'done', result: await find(value) }
    } catch (err) {
      next = { is: 'failed', problem: err instanceof LookupError ? err.problem : 'service' }
    }
    if (id === latest.current) setState(next)
  }
  return { value, state, change, submit }
}

const count = (n: number, one: string, many: string) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`

export function BreachCheck() {
  const email = useLookup<EmailResult>((v) => findBreaches(v.trim()))
  const password = useLookup<number>(countPassword)
  const [shown, setShown] = useState(false)

  const emailResult = email.state.is === 'done' ? email.state.result : undefined
  const emailFound = !!emailResult && emailResult.breaches.length + emailResult.pastes > 0
  const times = password.state.is === 'done' ? password.state.result : undefined

  return (
    <Shell current={tool}>
      <main>
        <div className="intro">
          <h1>Has your email or password leaked?</h1>
          <p>Check each one against known data breaches. They are looked up separately and never saved by this page.</p>
        </div>

        <div className="checks">
          <section className="check" data-found={emailResult && emailFound}>
            <h2>
              <label htmlFor="email">Email address</label>
            </h2>
            <form className="entry" onSubmit={email.submit}>
              <input
                id="email"
                type="email"
                required
                placeholder="you@example.com"
                aria-describedby="email-privacy"
                value={email.value}
                onChange={(e) => email.change(e.target.value)}
                autoComplete="off"
                spellCheck={false}
              />
              <button disabled={email.state.is === 'busy'} aria-label="Check email">Check</button>
            </form>
            <p id="email-privacy">Your address is sent to XposedOrNot, which runs the search.</p>
            <div className="answer" role="status">
              <Progress state={email.state} service="XposedOrNot" />
              {emailResult && (
                <>
                  <p className="big">
                    {emailResult.breaches.length > 0
                      ? count(emailResult.breaches.length, 'breach', 'breaches')
                      : emailFound
                        ? count(emailResult.pastes, 'paste', 'pastes')
                        : 'No match'}
                  </p>
                  <p>
                    {emailResult.breaches.length > 0
                      ? 'Details of each one are below.'
                      : emailFound
                        ? 'The address is in text dumps posted publicly, but not in a listed breach.'
                        : 'XposedOrNot has no public record of this address in a breach. New or sensitive breaches may not be listed.'}
                  </p>
                </>
              )}
            </div>
          </section>

          <section className="check" data-found={times === undefined ? undefined : times > 0}>
            <h2>
              <label htmlFor="password">Password</label>
            </h2>
            <form className="entry" onSubmit={password.submit}>
              <input
                id="password"
                type={shown ? 'text' : 'password'}
                required
                placeholder="Type a password"
                aria-describedby="password-privacy"
                value={password.value}
                onChange={(e) => password.change(e.target.value)}
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
              />
              <button type="button" aria-pressed={shown} onClick={() => setShown(!shown)}>
                {shown ? 'Hide' : 'Show'}
              </button>
              <button disabled={password.state.is === 'busy'} aria-label="Check password">Check</button>
            </form>
            <p id="password-privacy">Your password stays on this device. Only 5 characters of its scrambled form are sent.</p>
            <div className="answer" role="status">
              <Progress state={password.state} service="Have I Been Pwned" />
              {times !== undefined && (
                <>
                  <p className="big">{times > 0 ? 'Leaked' : 'No match'}</p>
                  <p>
                    {times > 0
                      ? `Seen ${count(times, 'time', 'times')} in breaches. Attackers try leaked passwords first, so stop using it everywhere.`
                      : 'Have I Been Pwned has not seen this password in a breach. It could still be easy to guess.'}
                  </p>
                </>
              )}
            </div>
          </section>
        </div>

        <div className="lower">
          {emailResult && emailResult.breaches.length > 0 && <BreachList {...emailResult} />}
          <div className="columns">
            <section>
              <h2>If something was found</h2>
              <ul className="tips">
                <li>Change the password on the breached site, and anywhere else you used it.</li>
                <li>Turn on two-step sign-in, starting with your email account.</li>
                <li>Expect convincing scam emails that quote your leaked details.</li>
                <li>
                  Choose a new password for each site and <a href="../password-strength/index.html">test its strength</a>.
                </li>
              </ul>
            </section>
            <section>
              <h2>Where the answers come from</h2>
              <p>
                Emails are checked with <a href="https://xposedornot.com">XposedOrNot</a>, which allows 25 checks an hour.
                Passwords are checked with Pwned Passwords from <a href="https://haveibeenpwned.com">Have I Been Pwned</a>.
              </p>
              <p className="note">
                Your browser turns the password into a 40-character code and sends the first 5. The service replies with
                every leaked code that starts that way, and your browser looks for yours.
              </p>
            </section>
          </div>
        </div>
      </main>
    </Shell>
  )
}

function Progress({ state, service }: { state: State<unknown>; service: string }) {
  if (state.is === 'busy') return <p>Checking…</p>
  if (state.is !== 'failed') return null
  const text = {
    offline: import.meta.env.MODE.startsWith('single-')
      ? `Could not reach ${service}. Claude's preview blocks requests to other sites, so live checks work only on the real site.`
      : `Could not reach ${service}. Check your connection, or whether something is blocking the request.`,
    limit: `${service} has had too many checks from your network. Try again in an hour.`,
    service: `${service} did not give a usable answer. Try again later.`,
  }[state.problem]
  return (
    <>
      <p className="big">Not checked</p>
      <p>{text}</p>
    </>
  )
}

function BreachList({ breaches, pastes }: { breaches: Breach[]; pastes: number }) {
  return (
    <section className="breaches">
      <h2>Breaches with this address</h2>
      <ul>
        {breaches.map((b, i) => (
          <li key={i}>
            <p className="year">{b.year || 'Date unknown'}</p>
            <div>
              <h3>{b.name}</h3>
              <p className="facts">
                {[b.domain, b.records > 0 && count(b.records, 'account', 'accounts'), b.passwords].filter(Boolean).join(' · ')}
              </p>
              {b.details && <p>{b.details}</p>}
            </div>
            {b.exposed.length > 0 && (
              <div>
                <h4>What leaked</h4>
                <p>{b.exposed.join(', ')}</p>
              </div>
            )}
          </li>
        ))}
      </ul>
      {pastes > 0 && <p className="note">The address also appears in {count(pastes, 'public text dump', 'public text dumps')}.</p>}
    </section>
  )
}
