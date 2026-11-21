import { createEffect, createMemo, createSignal, on, onCleanup } from 'solid-js'
import type { Accessor } from 'solid-js'
import { LIST_CONFIG } from '../posts/constants'
import type { PostSummary } from '@anurags-read/core/types'
import type { ListSearch } from '../posts/types'

/** Shows rows a page at a time and loads the next page as the sentinel under the list nears the viewport. */
export const usePagedRows = ({ rows, search }: { rows: Accessor<PostSummary[]>; search: Accessor<ListSearch> }) => {
  const [limit, setLimit] = createSignal(LIST_CONFIG.pageSize)
  const [sentinel, setSentinel] = createSignal<HTMLElement>()

  // Filter changes start the list over at one page; marking a post as read keeps the current length.
  createEffect(on(() => JSON.stringify(search()), () => setLimit(LIST_CONFIG.pageSize), { defer: true }))

  const shown = createMemo(() => rows().slice(0, limit()))
  const loadMore = () => setLimit((n) => Math.min(rows().length, n + LIST_CONFIG.pageSize))

  createEffect(() => {
    const element = sentinel()
    if (!element) return
    const observer = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && loadMore(), {
      rootMargin: `0px 0px ${LIST_CONFIG.loadAheadPx}px 0px`,
    })
    observer.observe(element)
    onCleanup(() => observer.disconnect())
  })

  return { shown, loadMore, sentinelRef: (element: HTMLElement) => setSentinel(element) }
}
