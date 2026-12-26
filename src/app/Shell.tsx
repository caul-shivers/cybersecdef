import { useEffect, useState, type ReactNode } from 'react'
import { Icon } from './Icon'
import type { Tool } from './tool'
import { tools } from './tools'

const KEY = 'sidebar'
const HOME_ICON = 'M4 11.5 12 4l8 7.5M6.5 9.5V20h11V9.5'
/** Matches the breakpoint in base.css: below it the sidebar is a bar across the top. */
const wide = window.matchMedia('(min-width: 800px)')

/** On a phone the menu always starts closed. Storage can be blocked, so never rely on it. */
function startsOpen(): boolean {
  if (!wide.matches) return false
  try {
    return localStorage.getItem(KEY) !== 'closed'
  } catch {
    return true
  }
}

/** The page frame: the collapsible sidebar and the current tool beside it, or the home page if there is none. */
export function Shell({ current, children }: { current?: Tool; children: ReactNode }) {
  const [open, setOpen] = useState(startsOpen)
  // Each tool's page is one folder below the home page.
  const root = current ? '../' : './'

  useEffect(() => {
    const reset = () => setOpen(startsOpen())
    wide.addEventListener('change', reset)
    return () => wide.removeEventListener('change', reset)
  }, [])

  function toggle() {
    setOpen(!open)
    if (!wide.matches) return
    try {
      localStorage.setItem(KEY, open ? 'closed' : 'open')
    } catch {
      // The menu still works, it just isn't remembered.
    }
  }

  return (
    <div className="shell">
      <header className="sidebar" data-open={open || undefined}>
        <div className="sidebar-top">
          <strong>CyberSecDef</strong>
          <button
            type="button"
            aria-expanded={open}
            aria-controls="tools"
            aria-label={open ? 'Collapse menu' : 'Expand menu'}
            title={open ? 'Collapse menu' : 'Expand menu'}
            onClick={toggle}
          >
            <Icon path="M4 7h16M4 12h16M4 17h16" />
          </button>
        </div>
        <nav id="tools" aria-label="Tools">
          <Item name="Home" icon={HOME_ICON} href={`${root}index.html`} current={!current} open={open} />
          {tools.map(({ tool, path }) => (
            <Item key={path} name={tool.name} icon={tool.icon} href={root + path} current={tool === current} open={open} />
          ))}
        </nav>
      </header>
      <div className="page">{children}</div>
    </div>
  )
}

function Item({ name, icon, href, current, open }: { name: string; icon: string; href: string; current: boolean; open: boolean }) {
  return (
    <a href={href} aria-current={current ? 'page' : undefined} aria-label={name} title={open ? undefined : name}>
      <Icon path={icon} />
      <span>{name}</span>
    </a>
  )
}
