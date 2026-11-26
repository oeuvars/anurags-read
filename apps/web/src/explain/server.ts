import { notFound } from '@tanstack/solid-router'
import { createServerFn } from '@tanstack/solid-start'

// Both modules are server only (the catalog JSON and the Anthropic key), so they load inside the handler.
// A rate limiting rule on the anurag.gg zone blocks an IP for 10s after 5 calls in 10s. It matches this function's
// URL, /_serverFn/<hash of file and export name>, so renaming this file or the export needs the rule's path updated.
export const explainSelection = createServerFn({ method: 'POST' })
  .validator((input: { postId: string; text: string }) => input)
  .handler(async ({ data: { postId, text } }) => {
    const [{ posts }, { explainer }] = await Promise.all([import('../posts'), import('./index')])
    const post = posts.find(postId)
    if (!post) throw notFound()
    return explainer.explain({ post, text })
  })
