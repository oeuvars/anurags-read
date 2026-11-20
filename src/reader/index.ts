import { LocalStore } from './local-store'
import { ReadingPositions } from './positions'
import { ReadMarks } from './read-marks'
import { ArticleSession } from './session'
import type { ArticleSessionOptions } from './types'

/** The reader module's facade: read marks and reading positions, both kept in this browser's localStorage. */
export class Reader {
  readonly marks: ReadMarks
  readonly #positions: ReadingPositions

  constructor() {
    const store = new LocalStore()
    this.marks = new ReadMarks({ store })
    this.#positions = new ReadingPositions({ store })
  }

  /** Starts tracking one article visit; call `close` on the result when the article unmounts. */
  openSession(options: ArticleSessionOptions) {
    const session = new ArticleSession({ ...options, positions: this.#positions })
    session.start()
    return session
  }
}

export const reader = new Reader()
