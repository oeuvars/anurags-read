import { notFound } from '@tanstack/solid-router'
import { createServerFn } from '@tanstack/solid-start'
import { getRequestHeader } from '@tanstack/solid-start/server'

// Both modules are server only (the catalog JSON and the Anthropic key), so they load inside the handler.
export const explainSelection = createServerFn({ method: 'POST' })
  .validator((input: { postId: string; text: string }) => input)
  .handler(async ({ data: { postId, text } }) => {
    const { env } = await import('cloudflare:workers')
    // Local dev has no cf-connecting-ip, so every local request shares one bucket.
    const { success } = await env.EXPLAIN_LIMIT.limit({ key: getRequestHeader('cf-connecting-ip') ?? 'local' })
    if (!success) throw new Error('Too many lookups. Try again in a minute.')
    const [{ posts }, { explainer }] = await Promise.all([import('../posts'), import('./index')])
    const post = posts.find(postId)
    if (!post) throw notFound()
    return explainer.explain({ post, text })
  })
