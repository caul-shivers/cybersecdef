import { Icon } from './Icon'
import { Shell } from './Shell'
import { tools } from './tools'

export function Home() {
  return (
    <Shell>
      <main className="home">
        <h1>Check your own security</h1>
        <ul>
          {tools.map(({ tool, path }) => (
            <li key={path}>
              <a href={`./${path}`}>
                <Icon path={tool.icon} />
                <h2>{tool.name}</h2>
                <p>{tool.description}</p>
              </a>
            </li>
          ))}
        </ul>
      </main>
    </Shell>
  )
}
