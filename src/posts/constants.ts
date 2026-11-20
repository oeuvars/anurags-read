import type { ListSearch } from './types'

export const SOURCES = [
  { company: 'Netflix', url: 'https://netflixtechblog.com/' },
  { company: 'Cloudflare', url: 'https://blog.cloudflare.com/' },
  { company: 'Stripe', url: 'https://stripe.dev/blog/topic/engineering' },
  { company: 'Meta', url: 'https://engineering.fb.com/' },
  { company: 'Uber', url: 'https://www.uber.com/us/en/blog/engineering/' },
  { company: 'GitHub', url: 'https://github.blog/engineering/' },
  { company: 'Slack', url: 'https://slack.engineering/' },
  { company: 'Discord', url: 'https://discord.com/category/engineering' },
  { company: 'Linear', url: 'https://linear.app/now' },
  { company: 'PlanetScale', url: 'https://planetscale.com/blog' },
  { company: 'Canva', url: 'https://www.canva.dev/blog/engineering/' },
  { company: 'AWS', url: 'https://www.allthingsdistributed.com/' },
] as const

export const VERDICT_BANDS = [
  { verdict: 'Must read', range: '8.5 to 10' },
  { verdict: 'Worth reading', range: '7.0 to 8.4' },
  { verdict: 'Skim', range: '5.0 to 6.9' },
  { verdict: 'Skip', range: '0 to 4.9' },
] as const

export const MUST_READ_MIN = 8.5

export const LIST_DEFAULTS: ListSearch = {
  blogs: [],
  min: 7,
  sort: 'blog',
  q: '',
  hideRead: false,
}

export const LIST_CONFIG = {
  pageSize: 16,
  /** Posts shown under each blog in the by-blog view. */
  perBlog: 4,
  searchDebounceMs: 120,
  /** How far below the viewport the next page starts loading. */
  loadAheadPx: 800,
}

export const READER_CONFIG = {
  /** Reading positions kept in localStorage; the oldest are dropped first. */
  maxSavedPositions: 200,
  savePositionDebounceMs: 250,
  /** How long the block you resumed at keeps its `data-resume` attribute. */
  resumeMarkMs: 5000,
  /** Distance below the viewport top at which a section counts as current. */
  spyLinePx: 120,
}
