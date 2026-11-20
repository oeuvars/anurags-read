import { createMemo } from 'solid-js'
import type { Accessor } from 'solid-js'
import { MUST_READ_MIN } from '../posts/constants'
import type { ListSearch, PostSummary } from '../posts/types'
import { readMarks } from '../reader/storage'

/** The posts that pass the filters, sorted, and the same rows grouped by blog. */
export const useListRows = ({ posts, search }: { posts: Accessor<PostSummary[]>; search: Accessor<ListSearch> }) => {
  const mustReads = createMemo(() => posts().filter((p) => p.score >= MUST_READ_MIN).length)

  const rows = createMemo(() => {
    const { blogs, min, sort, q, hideRead } = search()
    const needle = q.trim().toLowerCase()
    const read = readMarks()
    return posts()
      .filter(
        (p) =>
          (!blogs.length || blogs.includes(p.company)) &&
          p.score >= min &&
          !(hideRead && read[p.id]) &&
          (!needle ||
            [p.title, p.why, p.company, ...p.topics, ...p.summary].join(' ').toLowerCase().includes(needle)),
      )
      .toSorted((a, b) =>
        sort === 'date'
          ? b.published.localeCompare(a.published) || b.score - a.score
          : b.score - a.score || b.published.localeCompare(a.published),
      )
  })

  // Rows arrive best first, so blogs come out ordered by their best matching post.
  const groups = createMemo(() =>
    rows().reduce((acc, post) => {
      const group = acc.get(post.company)
      if (group) group.push(post)
      else acc.set(post.company, [post])
      return acc
    }, new Map<string, PostSummary[]>()),
  )

  return { mustReads, rows, groups }
}
