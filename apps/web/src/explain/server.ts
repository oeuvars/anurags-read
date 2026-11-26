import { notFound } from '@tanstack/solid-router'
import { createServerFn } from '@tanstack/solid-start'

// Both modules are server only (the catalog JSON and the Anthropic key), so they load inside the handler.
export const explainSelection = createServerFn({ method: 'POST' })
  .validator((input: { postId: string; text: string }) => input)
  .handler(async ({ data: { postId, text } }) => {
    const [{ posts }, { explainer }] = await Promise.all([import('../posts'), import('./index')])
    const post = posts.find(postId)
    if (!post) throw notFound()
    return explainer.explain({ post, text })
  })
