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
}

// Readable blocks carry `data-block`; a saved reading position is an index into them.
export const BLOCK_ATTRS = { 'data-block': '' }
