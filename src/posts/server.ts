import { notFound } from '@tanstack/solid-router'
import { createServerFn } from '@tanstack/solid-start'
import type { PostSummary } from './types'

// The catalog is ~3 MB of JSON, so it is imported inside the handlers to keep it out of the client bundle.

export const getPosts = createServerFn({ method: 'GET' }).handler(async () => {
  const { posts } = await import('./catalog')
  return posts.map(({ deep: _deep, brief: _brief, ...summary }): PostSummary => summary)
})

export const getPost = createServerFn({ method: 'GET' })
  .validator((id: string) => id)
  .handler(async ({ data: id }) => {
    const { posts } = await import('./catalog')
    const post = posts.find((p) => p.id === id)
    if (!post) throw notFound()
    return post
  })
