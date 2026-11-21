import { READER_CONFIG, STORAGE_KEYS } from '../constants'
import type { LocalStore } from '../local-store'
import type { ReadingPosition } from '../types'

/** Where the reader stopped in each article, newest first, capped at READER_CONFIG.maxSavedPositions. */
export class ReadingPositions {
  readonly #store: LocalStore

  constructor({ store }: { store: LocalStore }) {
    this.#store = store
  }

  load(id: string): ReadingPosition | undefined {
    return this.#all()[id]
  }

  save({ id, position }: { id: string; position: ReadingPosition }) {
    const kept = Object.entries({ ...this.#all(), [id]: position })
      .toSorted(([, a], [, b]) => b.t - a.t)
      .slice(0, READER_CONFIG.maxSavedPositions)
    this.#store.save({ key: STORAGE_KEYS.positions, value: Object.fromEntries(kept) })
  }

  #all() {
    return this.#store.load<Record<string, ReadingPosition>>({ key: STORAGE_KEYS.positions, fallback: {} })
  }
}
