import { createSignal } from 'solid-js'
import { READER_CONFIG, STORAGE_KEYS } from './constants'
import type { ReadingPosition } from './types'

// localStorage throws in private windows and when site data is blocked; treat that as empty storage.
const load = <T,>({ key, fallback }: { key: string; fallback: T }): T => {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
    return typeof value === 'object' && value !== null ? (value as T) : fallback
  } catch {
    return fallback
  }
}

const save = ({ key, value }: { key: string; value: unknown }) => {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {}
}

// A signal so rows re-render when a post is marked. It starts empty so server and client render the same markup;
// `loadReadMarks` fills it after hydration, and every write goes through it or toggleRead, which also save.
const [marks, setMarks] = createSignal<Record<string, true>>({})

export const isRead = (id: string) => !!marks()[id]

export const loadReadMarks = () => setMarks(load({ key: STORAGE_KEYS.read, fallback: {} }))

export const toggleRead = (id: string) => {
  const { [id]: wasRead, ...rest } = marks()
  const next = wasRead ? rest : { ...rest, [id]: true as const }
  setMarks(next)
  save({ key: STORAGE_KEYS.read, value: next })
}

export const loadPosition = (id: string): ReadingPosition | undefined =>
  load<Record<string, ReadingPosition>>({ key: STORAGE_KEYS.positions, fallback: {} })[id]

export const savePosition = ({ id, position }: { id: string; position: ReadingPosition }) => {
  const saved = load<Record<string, ReadingPosition>>({ key: STORAGE_KEYS.positions, fallback: {} })
  const kept = Object.entries({ ...saved, [id]: position })
    .toSorted(([, a], [, b]) => b.t - a.t)
    .slice(0, READER_CONFIG.maxSavedPositions)
  save({ key: STORAGE_KEYS.positions, value: Object.fromEntries(kept) })
}
