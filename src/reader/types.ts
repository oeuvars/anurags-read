export interface ReadingPosition {
  /** Index of the first readable block below the article header. */
  block: number
  /** Saved time in ms, used to drop the oldest positions. */
  t: number
}
