import { MUST_READ_MIN } from '../posts/constants'
import type { ListSearch, PostSummary } from '../posts/types'
import { reader } from '../reader'
import type { ReadMarks } from '../reader/read-marks'

/** The reading list's rules: which posts pass the filters, in what order, and how they group by blog. */
export class ReadingList {
  readonly #marks: ReadMarks

  constructor({ marks }: { marks: ReadMarks }) {
    this.#marks = marks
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
