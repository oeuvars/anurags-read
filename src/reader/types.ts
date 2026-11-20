export interface ReadingPosition {
  /** Index of the first readable block below the article header. */
  block: number
  /** Saved time in ms, used to drop the oldest positions. */
  t: number
}

/** What an article session needs from the page it runs on. */
export interface ArticleSessionOptions {
  id: string
  /** The article's readable blocks, in order. */
  blocks: () => HTMLElement[]
  /** Viewport y of the sticky bar's bottom edge, where reading happens. */
  readingLine: () => number
  /** Ids of the article's headings, in order. */
  headingIds: () => string[]
  /** Called with the heading the reader is in, for the "On this page" list. */
  onActive: (id: string | undefined) => void
}
