import type { ListSearch, Sort } from './types'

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

/** Best first. `min` is the lowest score in the band; the article's score line spaces the bands by it. */
export const VERDICT_BANDS = [
  { verdict: 'Must read', range: '8.5 to 10', min: 8.5 },
  { verdict: 'Worth reading', range: '7.0 to 8.4', min: 7 },
  { verdict: 'Skim', range: '5.0 to 6.9', min: 5 },
  { verdict: 'Skip', range: '0 to 4.9', min: 0 },
] as const

export const MAX_SCORE = 10

/** Every verdict, best first. */
export const VERDICTS = VERDICT_BANDS.map((band) => band.verdict)

export const MUST_READ_MIN = 8.5

export const SORT_OPTIONS: ReadonlyArray<{ sort: Sort; label: string }> = [
  { sort: 'blog', label: 'By blog' },
  { sort: 'score', label: 'Top scored' },
  { sort: 'date', label: 'Newest' },
]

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

/** dayjs formats for a post's `published` day. */
export const DATE_FORMATS = {
  day: 'D MMM YYYY',
  year: 'YYYY',
}
