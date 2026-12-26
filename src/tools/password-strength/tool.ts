import type { Tool } from '../../app/tool'

export default {
  name: 'Password strength',
  description: 'See how long a password would take to guess, and which parts are predictable.',
  icon: 'M6 11h12v9H6zM8.5 11V7.5a3.5 3.5 0 0 1 7 0V11M12 14.5v2',
  order: 1,
  hosts: [], // no requests at all
} satisfies Tool
