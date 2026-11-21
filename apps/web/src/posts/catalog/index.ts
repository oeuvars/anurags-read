import audio from '../../../../../data/audio.json?raw'
import raw from '../../../../../data/posts.json?raw'
import type { Post } from '@anurags-read/core/types'
import type { PostParser } from '@anurags-read/core'

/** Every post in data/posts.json with its narration key from data/audio.json, parsed once when the catalog is built. */
export class Catalog {
  readonly #posts: Post[]

  constructor({ parser }: { parser: PostParser }) {
    this.#posts = parser.parseAll({ raw: JSON.parse(raw), audio: JSON.parse(audio) })
  }

  all(): Post[] {
    return this.#posts
  }

  find(id: string): Post | undefined {
    return this.#posts.find((post) => post.id === id)
  }
}
