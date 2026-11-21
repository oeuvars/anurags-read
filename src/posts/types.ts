export type Verdict = 'Must read' | 'Worth reading' | 'Skim' | 'Skip'

/** `blog` groups the list by blog, best posts first; the others are flat lists. */
export type Sort = 'blog' | 'score' | 'date'

export interface Mechanism {
  name: string
  detail: string[]
}

export interface Decision {
  choice: string
  rejected: string
  why: string
}

export interface GlossaryEntry {
  term: string
  meaning: string
}

export interface Deep {
  context: string[]
  architecture: string[]
  mechanisms: Mechanism[]
  decisions: Decision[]
  numbers: string[]
  failures: string[]
  lessons: string[]
  glossary: GlossaryEntry[]
}

/** The older, shorter breakdown format, still present on some posts. */
export interface Brief {
  problem: string[]
  approach: string[]
  numbers: string[]
  tradeoffs: string[]
  lessons: string[]
}

/** A post as the reading list needs it: everything except the breakdowns. */
export interface PostSummary {
  id: string
  company: string
  title: string
  url: string
  published: string
  score: number
  verdict: Verdict
  why: string
  topics: string[]
  level: string
  minutes: number
  summary: string[]
}

export interface Post extends PostSummary {
  deep: Deep | null
  brief: Brief | null
  /** The narration's object key in the audio bucket, or null when the post has no narration. */
  audio: string | null
}

export interface ListSearch {
  blogs: string[]
  min: number
  sort: Sort
  q: string
  hideRead: boolean
}
