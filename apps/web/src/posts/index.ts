import { Catalog } from './catalog'
import { PostParser } from '@anurags-read/core'
import type { Post, PostSummary } from '@anurags-read/core/types'

/**
 * The posts module's facade. Server only: building it parses the whole catalog, so server functions import it
 * lazily (see server.ts) and the browser bundle never includes it.
 */
export class Posts {
  readonly #catalog = new Catalog({ parser: new PostParser() })

  /** Every post without its breakdowns, for the reading list. */
  summaries(): PostSummary[] {
    return this.#catalog.all().map(({ deep: _deep, brief: _brief, audio: _audio, ...summary }) => summary)
  }

  find(id: string): Post | undefined {
    return this.#catalog.find(id)
  }
}

export const posts = new Posts()
