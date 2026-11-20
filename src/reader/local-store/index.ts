/** JSON objects in localStorage. Storage throws in private windows and when site data is blocked: reads fall back, writes are dropped. */
export class LocalStore {
  load<T>({ key, fallback }: { key: string; fallback: T }): T {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
      return typeof value === 'object' && value !== null ? (value as T) : fallback
    } catch {
      return fallback
    }
  }

  save({ key, value }: { key: string; value: unknown }) {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {}
  }
}
