export const STORAGE_KEYS = {
  read: 'anurags-read:read',
  positions: 'anurags-read:positions',
}

export const READER_CONFIG = {
  /** Reading positions kept in localStorage; the oldest are dropped first. */
  maxSavedPositions: 200,
  savePositionDebounceMs: 250,
  /** How long the block you resumed at keeps its `data-resume` attribute. */
  resumeMarkMs: 5000,
  /** Distance below the viewport top at which a section counts as current. */
  spyLinePx: 120,
  /** How far past the sticky bar's bottom edge a block must reach to count as the one being read. */
  readingLineSlackPx: 8,
  /** Space left between the sticky bar and the block you resume at. */
  resumeGapPx: 28,
  /** Scroll slack that still counts as the bottom of the page, which marks the last heading current. */
  bottomSlackPx: 4,
  /** After a click in the section index, how long the scroll spy waits for the page to arrive if `scrollend` never fires. */
  jumpLockMs: 1200,
}

/** Events that mean the reader moved the page themselves, which stops the resume jump. */
export const USER_MOVE_EVENTS = ['wheel', 'touchstart', 'keydown'] as const

// Readable blocks carry `data-block`; a saved reading position is an index into them.
export const BLOCK_ATTRS = { 'data-block': '' }
