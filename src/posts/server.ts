import { notFound } from '@tanstack/solid-router'
import { createServerFn } from '@tanstack/solid-start'

// The catalog is ~3 MB of JSON, so the posts module is imported inside the handlers to keep it out of the client bundle.

export const getPosts = createServerFn({ method: 'GET' }).handler(async () => {
  const { posts } = await import('./index')
  return posts.summaries()
})

export const getPost = createServerFn({ method: 'GET' })
  .validator((id: string) => id)
  .handler(async ({ data: id }) => {
    const { posts } = await import('./index')
    const post = posts.find(id)
    if (!post) throw notFound()
    return post
  })
