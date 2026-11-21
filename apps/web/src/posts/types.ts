/** `blog` groups the list by blog, best posts first; the others are flat lists. */
export type Sort = 'blog' | 'score' | 'date'

export interface ListSearch {
  blogs: string[]
  min: number
  sort: Sort
  q: string
  hideRead: boolean
}
