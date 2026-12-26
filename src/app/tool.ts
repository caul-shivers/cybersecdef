/** What a tool says about itself in its `tool.ts`. The menu, home page and build all read it. */
export interface Tool {
  name: string
  /** One sentence for the home page. */
  description: string
  /** An SVG path on a 24 by 24 grid. */
  icon: string
  /** Position in the menu, lowest first. */
  order: number
  /** The only hosts the page may contact, such as `https://api.example.com`. The browser blocks the rest. */
  hosts: string[]
}
