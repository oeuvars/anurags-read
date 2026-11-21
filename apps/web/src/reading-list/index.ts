import { LIST_DEFAULTS, MUST_READ_MIN, SORT_OPTIONS, SOURCES } from '../posts/constants'
import type { PostSummary } from '@anurags-read/core/types'
import type { ListSearch } from '../posts/types'
import { reader } from '../reader'
import type { ReadMarks } from '../reader/read-marks'

/** The reading list's rules: which posts pass the filters, in what order, and how they group by blog. */
export class ReadingList {
  readonly #marks: ReadMarks

  constructor({ marks }: { marks: ReadMarks }) {
    this.#marks = marks
  }

  /** The list's filters from unchecked URL input: unknown blogs, out-of-range scores and unknown sorts fall back to defaults. */
  parseSearch(search: Partial<ListSearch>): ListSearch {
    return {
      blogs: Array.isArray(search.blogs)
        ? search.blogs.filter((b) => SOURCES.some((s) => s.company === b))
        : LIST_DEFAULTS.blogs,
      min: typeof search.min === 'number' && search.min >= 0 && search.min <= 10 ? search.min : LIST_DEFAULTS.min,
      sort: SORT_OPTIONS.find((s) => s.sort === search.sort)?.sort ?? LIST_DEFAULTS.sort,
      q: typeof search.q === 'string' ? search.q : LIST_DEFAULTS.q,
      hideRead: search.hideRead === true,
    }
  }

  countMustReads(posts: PostSummary[]) {
    return posts.filter((p) => p.score >= MUST_READ_MIN).length
  }

  select({ posts, search }: { posts: PostSummary[]; search: ListSearch }) {
    const { blogs, min, sort, q, hideRead } = search
    const needle = q.trim().toLowerCase()
    return posts
      .filter(
        (p) =>
          (!blogs.length || blogs.includes(p.company)) &&
          p.score >= min &&
          !(hideRead && this.#marks.isRead(p.id)) &&
          (!needle ||
            [p.title, p.why, p.company, ...p.topics, ...p.summary].join(' ').toLowerCase().includes(needle)),
      )
      .toSorted((a, b) =>
        sort === 'date'
          ? b.published.localeCompare(a.published) || b.score - a.score
          : b.score - a.score || b.published.localeCompare(a.published),
      )
  }

  // Rows arrive best first, so blogs come out ordered by their best matching post.
  groupByBlog(rows: PostSummary[]) {
    return rows.reduce((acc, post) => {
      const group = acc.get(post.company)
      if (group) group.push(post)
      else acc.set(post.company, [post])
      return acc
    }, new Map<string, PostSummary[]>())
  }
}

export const readingList = new ReadingList({ marks: reader.marks })
