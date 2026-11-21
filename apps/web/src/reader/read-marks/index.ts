import { createSignal } from 'solid-js'
import type { Accessor, Setter } from 'solid-js'
import { STORAGE_KEYS } from '../constants'
import type { LocalStore } from '../local-store'

/**
 * Which posts the reader has marked as read. A signal, so rows re-render when a post is marked. It starts empty so
 * server and client render the same markup; `load` fills it after hydration.
 */
export class ReadMarks {
  readonly #store: LocalStore
  readonly #marks: Accessor<Record<string, true>>
  readonly #setMarks: Setter<Record<string, true>>

  constructor({ store }: { store: LocalStore }) {
    this.#store = store
    ;[this.#marks, this.#setMarks] = createSignal<Record<string, true>>({})
  }

  isRead(id: string) {
    return !!this.#marks()[id]
  }

  load() {
    this.#setMarks(this.#store.load({ key: STORAGE_KEYS.read, fallback: {} }))
  }

  toggle(id: string) {
    const { [id]: wasRead, ...rest } = this.#marks()
    const next = wasRead ? rest : { ...rest, [id]: true as const }
    this.#setMarks(next)
    this.#store.save({ key: STORAGE_KEYS.read, value: next })
  }
}
