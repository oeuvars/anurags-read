import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { env } from 'cloudflare:workers'
import { z } from 'zod'
import type { Post } from '@anurags-read/core/types'
import { EXPLAIN_CONFIG, EXPLAIN_SYSTEM } from './constants'
import type { Explanation } from './types'

const ExplanationSchema = z.object({ definition: z.string(), example: z.string() })

const squash = (text: string) => text.replace(/\s+/g, ' ').trim()

/** Every string the article page renders from a post, in page order. */
const passagesOf = (post: Post) =>
  [
    post.title,
    post.why,
    ...post.summary,
    ...(post.deep
      ? [
          ...post.deep.context,
          ...post.deep.architecture,
          ...post.deep.mechanisms.flatMap((m) => [m.name, ...m.detail]),
          ...post.deep.decisions.flatMap((d) => [d.choice, d.rejected, d.why]),
          ...post.deep.numbers,
          ...post.deep.failures,
          ...post.deep.lessons,
          ...post.deep.glossary.flatMap((g) => [g.term, g.meaning]),
        ]
      : []),
    ...(post.brief
      ? [...post.brief.problem, ...post.brief.approach, ...post.brief.numbers, ...post.brief.tradeoffs, ...post.brief.lessons]
      : []),
  ].map(squash)

/**
 * Short definitions of text a reader highlights in an article. Server only: it holds the Anthropic key, so the server
 * function imports it lazily and the browser bundle never includes it.
 */
export class Explainer {
  #client: Anthropic | undefined

  async explain({ post, text }: { post: Post; text: string }): Promise<Explanation> {
    const selection = squash(text)
    const passages = passagesOf(post)
    // Only text from the post is explained, so the endpoint can't be used as a free general-purpose Claude proxy.
    if (!selection || selection.length > EXPLAIN_CONFIG.maxChars || !passages.join(' ').includes(selection)) {
      throw new Error('The selection is not text from this post.')
    }
    const passage = passages.find((p) => p.includes(selection))

    this.#client ??= new Anthropic({ apiKey: env.ANTHROPIC_API_KEY })
    const response = await this.#client.beta.messages.parse({
      model: EXPLAIN_CONFIG.model,
      max_tokens: EXPLAIN_CONFIG.maxTokens,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: EXPLAIN_SYSTEM,
      output_config: { effort: EXPLAIN_CONFIG.effort, format: betaZodOutputFormat(ExplanationSchema) },
      messages: [
        {
          role: 'user',
          content: [`Post: ${post.title} (${post.company})`, passage && passage !== selection ? `Passage: ${passage}` : '', `Highlighted: ${selection}`]
            .filter(Boolean)
            .join('\n'),
        },
      ],
    })
    if (response.stop_reason === 'refusal' || !response.parsed_output) throw new Error('Claude could not explain that.')
    return response.parsed_output
  }
}

export const explainer = new Explainer()
