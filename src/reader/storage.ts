import { createSignal } from 'solid-js'
import { READER_CONFIG } from '../posts/constants'
import type { ReadingPosition } from './types'

const READ_KEY = 'anurags-read:read'
const POSITIONS_KEY = 'anurags-read:positions'

// localStorage throws in private windows and when site data is blocked; treat that as empty storage.
const load = <T,>(key: string, fallback: T): T => {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
    return typeof value === 'object' && value !== null ? (value as T) : fallback
  } catch {
    return fallback
  }
}

const save = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {}
}

// Starts empty so server and client render the same markup; `loadReadMarks` fills it after hydration.
const [readMarks, setReadMarks] = createSignal<Record<string, true>>({})

export { readMarks }

export const loadReadMarks = () => setReadMarks(load(READ_KEY, {}))

export const toggleRead = (id: string) => {
  const { [id]: wasRead, ...rest } = readMarks()
  const next = wasRead ? rest : { ...rest, [id]: true as const }
  setReadMarks(next)
  save(READ_KEY, next)
}

export const loadPosition = (id: string): ReadingPosition | undefined =>
  load<Record<string, ReadingPosition>>(POSITIONS_KEY, {})[id]

export const savePosition = (id: string, position: ReadingPosition) => {
  const kept = Object.entries({ ...load<Record<string, ReadingPosition>>(POSITIONS_KEY, {}), [id]: position })
    .sort(([, a], [, b]) => b.t - a.t)
    .slice(0, READER_CONFIG.maxSavedPositions)
  save(POSITIONS_KEY, Object.fromEntries(kept))
}
