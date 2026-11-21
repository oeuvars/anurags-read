/**
 * Turn each post's article page into a narration script: the page text word for word, in page order, with the
 * narrator's speech habits from pipeline/narration-rules.md added by Claude. Every page word must survive in
 * order, or the post fails and is retried on the next run.
 *
 * Covers posts scoring at least NARRATION_CONFIG.minScore, or the post ids given. A post is narrated again only
 * when its page text, the rules or the model settings change. Needs ANTHROPIC_API_KEY or an `ant auth login` profile.
 * Usage: bun run narrate [post id ...]
 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import Anthropic from '@anthropic-ai/sdk'
import { PostParser } from '../../src/posts/catalog/post-parser'
import type { Post } from '../../src/posts/types'
import { NARRATION_CONFIG } from './constants'

const ids = new Set(process.argv.slice(2))
const rules = readFileSync(NARRATION_CONFIG.rulesPath, 'utf8')
// The page's own parser, so older documents' shapes read the same here as on the page.
const posts = new PostParser().parseAll({ raw: JSON.parse(readFileSync(NARRATION_CONFIG.postsPath, 'utf8')), audio: {} })
const narrations: Record<string, { hash: string; script: string }> = existsSync(NARRATION_CONFIG.outPath)
  ? JSON.parse(readFileSync(NARRATION_CONFIG.outPath, 'utf8'))
  : {}

const unknown = [...ids].filter((id) => !posts.some((post) => post.id === id))
if (unknown.length > 0) throw new Error(`Unknown post ids: ${unknown.join(', ')}`)

// Headings, names and table cells carry no full stop on the page; the voice needs one to pause after them.
const sentence = (text: string) => (/[.?!]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`)

/**
 * The article page as paragraphs: the header, then one per section under its heading, in the order
 * src/routes/posts.$postId.tsx shows them. Empty sections drop out, as they do on the page.
 */
const pageText = ({ title, why, summary, deep, brief }: Post) => {
  const sections: [string, string[]][] = deep?.architecture.length
    ? [
        ['Context', deep.context],
        ['Architecture', deep.architecture],
        ['Mechanisms', deep.mechanisms.flatMap((m, i) => [`Mechanism ${i + 1}, ${m.name}`, ...m.detail])],
        [
          'Design decisions',
          deep.decisions.flatMap((d, i) => [
            `Decision ${i + 1}, ${d.choice}`,
            ...(d.rejected ? [`Instead of ${d.rejected}`] : []),
            d.why,
          ]),
        ],
        ['Key numbers', deep.numbers],
        ['Failures and limits', deep.failures],
        ['Lessons you can use', deep.lessons],
        ['Glossary', deep.glossary.flatMap((g) => [g.term, g.meaning])],
      ]
    : brief?.approach.length
      ? [
          ['The problem', brief.problem],
          ['What they built', brief.approach],
          ['Key numbers', brief.numbers],
          ['Trade-offs and failures', brief.tradeoffs],
          ['Lessons you can use', brief.lessons],
        ]
      : [['Summary', summary]]
  return [[title, why], ...sections.filter(([, lines]) => lines.length > 0).map(([heading, lines]) => [heading, ...lines])]
    .map((lines) => lines.filter(Boolean).map(sentence).join(' '))
    .join('\n\n')
}

const words = (text: string): string[] => text.toLowerCase().replaceAll('’', "'").match(/[\p{L}\p{N}']+/gu) ?? []

const queue = posts
  .filter((post) => (ids.size === 0 ? post.score >= NARRATION_CONFIG.minScore : ids.has(post.id)))
  .map((post) => {
    const input = pageText(post)
    const hash = createHash('sha256')
      .update(JSON.stringify({ rules, model: NARRATION_CONFIG.model, effort: NARRATION_CONFIG.effort, input }))
      .digest('hex')
    return { id: post.id, input, hash }
  })
  .filter((job) => narrations[job.id]?.hash !== job.hash)

const client = new Anthropic({ maxRetries: NARRATION_CONFIG.maxRetries })
const total = queue.length
const failures: string[] = []
let done = 0

const narrate = async ({ id, input, hash }: (typeof queue)[number]) => {
  const response = await client.beta.messages.create({
    model: NARRATION_CONFIG.model,
    max_tokens: NARRATION_CONFIG.maxTokens,
    betas: ['server-side-fallback-2026-07-01'],
    // When a safety classifier declines, the API reruns the request on a fallback model it picks.
    fallbacks: 'default',
    output_config: { effort: NARRATION_CONFIG.effort },
    system: rules,
    messages: [{ role: 'user', content: input }],
  })
  if (response.stop_reason !== 'end_turn') throw new Error(`stopped with ${response.stop_reason}`)

  const script = response.content
    .flatMap((block) => (block.type === 'text' ? [block.text] : []))
    .join('')
    .trim()
  // Every page word must appear in the script in order; the model may only add words around them.
  const spoken = words(script)
  const missing = words(input).reduce(
    ({ at, lost }, word) => {
      const found = spoken.indexOf(word, at)
      return found === -1 ? { at, lost: [...lost, word] } : { at: found + 1, lost }
    },
    { at: 0, lost: [] as string[] },
  ).lost
  if (missing.length > 0) throw new Error(`dropped page words: ${missing.slice(0, 8).join(', ')}`)
  // Real stumbles repeat one or two words. A longer repeat echoes a finished phrase, unless the page itself has it.
  const page = words(input).join(' ')
  const echoes = spoken.flatMap((_, i) =>
    [3, 4, 5, 6, 7, 8].flatMap((n) => {
      const chunk = spoken.slice(i, i + n).join(' ')
      const echoed = i + 2 * n <= spoken.length && spoken.slice(i + n, i + 2 * n).join(' ') === chunk
      return echoed && !page.includes(`${chunk} ${chunk}`) ? [chunk] : []
    }),
  )
  if (echoes.length > 0) throw new Error(`echoed phrases: ${echoes.slice(0, 4).join(' | ')}`)

  narrations[id] = { hash, script }
  // Written after every post so an interrupted run keeps what it finished. Sorted keys keep diffs small.
  const sorted = Object.entries(narrations).toSorted(([a], [b]) => a.localeCompare(b))
  writeFileSync(NARRATION_CONFIG.outPath, JSON.stringify(Object.fromEntries(sorted), null, 1))
  done += 1
  console.log(`${done}/${total}`, id, spoken.length - words(input).length, 'words added')
}

const work = async (): Promise<void> => {
  const job = queue.shift()
  if (!job) return
  // A rejected script is usually fine on a second try, so each post gets a few attempts before it counts as failed.
  const attempt = (left: number): Promise<unknown> =>
    narrate(job).catch((error) =>
      left > 1 ? attempt(left - 1) : failures.push(`${job.id}: ${error instanceof Error ? error.message : error}`),
    )
  await attempt(NARRATION_CONFIG.attempts)
  return work()
}

console.log(total, 'posts to narrate')
await Promise.all(Array.from({ length: NARRATION_CONFIG.concurrency }, work))

if (failures.length > 0) {
  console.error(failures.length, 'failed:\n' + failures.join('\n'))
  process.exitCode = 1
}
