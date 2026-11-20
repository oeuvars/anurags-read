import { useNavigate, useSearch } from '@tanstack/solid-router'
import { onCleanup } from 'solid-js'
import { LIST_CONFIG } from '../posts/constants'
import type { ListSearch } from '../posts/types'

/** The list's filters, kept in the URL. Updates replace the history entry, so Back leaves the list instead of undoing filters. */
export const useListSearch = () => {
  const search = useSearch({ from: '/' })
  const navigate = useNavigate({ from: '/' })
  let queryTimer: ReturnType<typeof setTimeout> | undefined
  onCleanup(() => clearTimeout(queryTimer))

  const update = (patch: Partial<ListSearch>) =>
    navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true, resetScroll: false })

  // The query reaches the URL once typing pauses, not on every keystroke.
  const setQuery = (q: string) => {
    clearTimeout(queryTimer)
    queryTimer = setTimeout(() => update({ q }), LIST_CONFIG.searchDebounceMs)
  }

  return { search, update, setQuery }
}
