import { createMemo } from 'solid-js'
import type { Accessor } from 'solid-js'
import type { PostSummary } from '@anurags-read/core/types'
import type { ListSearch } from '../posts/types'
import { readingList } from './index'

/** The reading list's rows as memos, recomputed when the posts, the filters or the read marks change. */
export const useListRows = ({ posts, search }: { posts: Accessor<PostSummary[]>; search: Accessor<ListSearch> }) => {
  const mustReads = createMemo(() => readingList.countMustReads(posts()))
  const rows = createMemo(() => readingList.select({ posts: posts(), search: search() }))
  const groups = createMemo(() => readingList.groupByBlog(rows()))
  return { mustReads, rows, groups }
}
