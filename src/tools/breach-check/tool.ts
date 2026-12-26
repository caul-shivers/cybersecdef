import type { Tool } from '../../app/tool'

export default {
  name: 'Breach check',
  description: 'Find out whether your email address or password has appeared in a known data breach.',
  icon: 'M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5 20.5 20.5M10.5 7.5v3.5M10.5 13.4v.1',
  order: 2,
  hosts: ['https://api.pwnedpasswords.com', 'https://api.xposedornot.com'],
} satisfies Tool
