/**
 * Turn each post's article page into a narration script: the page text word for word, in page order, with the
 * narrator's speech habits from pipeline/narration-rules.md added by Claude, one paragraph per request. Every page
 * word must survive in order; a paragraph whose rewrite keeps failing that check is read as the page has it.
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
const { reactions } = NARRATION_CONFIG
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
      .update(JSON.stringify({ rules, model: NARRATION_CONFIG.model, effort: NARRATION_CONFIG.effort, reactions, input }))
      .digest('hex')
    return { id: post.id, input, hash }
  })
  .filter((job) => narrations[job.id]?.hash !== job.hash)

const client = new Anthropic({ maxRetries: NARRATION_CONFIG.maxRetries })
const total = queue.length
const failures: string[] = []
let done = 0

/** One paragraph in the narrator's voice, or an error when Claude's version fails a check. */
const rewrite = async ({ paragraph, reaction }: { paragraph: string; reaction: string }) => {
  const response = await client.messages.create({
    model: NARRATION_CONFIG.model,
    max_tokens: NARRATION_CONFIG.maxTokens,
    thinking: { type: 'disabled' },
    output_config: { effort: NARRATION_CONFIG.effort },
    system: rules,
    messages: [{ role: 'user', content: `<page>\n${paragraph}\n</page>\n<reaction>${reaction}</reaction>` }],
  })
  if (response.stop_reason !== 'end_turn') throw new Error(`stopped with ${response.stop_reason}`)

  const script = response.content
    .flatMap((block) => (block.type === 'text' ? [block.text] : []))
    .join('')
    .trim()
  // Every page word must appear in the script in order, apart from a few small words speech moves around.
  const spoken = words(script)
  const missing = words(paragraph).reduce(
    ({ at, lost }, word) => {
      const found = spoken.indexOf(word, at)
      return found === -1 ? { at, lost: [...lost, word] } : { at: found + 1, lost }
    },
    { at: 0, lost: [] as string[] },
  ).lost
  const { max, words: loose } = NARRATION_CONFIG.looseWords
  const lost = missing.filter((word) => !(loose as readonly string[]).includes(word))
  if (lost.length > 0 || missing.length > max) throw new Error(`dropped page words: ${missing.slice(0, 8).join(', ')}`)
  // Real stumbles repeat one or two words. A longer repeat echoes a finished phrase, unless the page itself has it.
  const page = words(paragraph).join(' ')
  const echoes = spoken.flatMap((_, i) =>
    [3, 4, 5, 6, 7, 8].flatMap((n) => {
      const chunk = spoken.slice(i, i + n).join(' ')
      const echoed = i + 2 * n <= spoken.length && spoken.slice(i + n, i + 2 * n).join(' ') === chunk
      return echoed && !page.includes(`${chunk} ${chunk}`) ? [chunk] : []
    }),
  )
  if (echoes.length > 0) throw new Error(`echoed phrases: ${echoes.slice(0, 4).join(' | ')}`)
  return script
}

// Small requests keep one slip from costing a whole page. A paragraph that keeps failing is read as the page has it.
const voice = (
  { paragraph, reaction }: { paragraph: string; reaction: string },
  left: number = NARRATION_CONFIG.attempts,
): Promise<string | null> =>
  rewrite({ paragraph, reaction }).catch(() => (left > 1 ? voice({ paragraph, reaction }, left - 1) : null))

const narrate = async ({ id, input, hash }: (typeof queue)[number]) => {
  const paragraphs = input.split('\n\n')
  // Each post starts at a different point in the pool, taken from its id, so posts don't all open alike.
  const offset = parseInt(createHash('sha256').update(id).digest('hex').slice(0, 8), 16)
  const voiced = await Promise.all(paragraphs.map((paragraph, i) =>
      voice({ paragraph, reaction: reactions[(offset + i) % reactions.length] }),
    ),)
  const script = voiced.map((text, i) => text ?? paragraphs[i]).join('\n\n')
  const plain = voiced.filter((text) => text === null).length

  narrations[id] = { hash, script }
  // Written after every post so an interrupted run keeps what it finished. Sorted keys keep diffs small.
  const sorted = Object.entries(narrations).toSorted(([a], [b]) => a.localeCompare(b))
  writeFileSync(NARRATION_CONFIG.outPath, JSON.stringify(Object.fromEntries(sorted), null, 1))
  done += 1
  console.log(`${done}/${total}`, id, words(script).length - words(input).length, 'words added', plain, 'paragraphs plain')
}

const work = async (): Promise<void> => {
  const job = queue.shift()
  if (!job) return
  await narrate(job).catch((error) => failures.push(`${job.id}: ${error instanceof Error ? error.message : error}`))
  return work()
}

console.log(total, 'posts to narrate')
await Promise.all(Array.from({ length: NARRATION_CONFIG.concurrency }, work))

if (failures.length > 0) {
  console.error(failures.length, 'failed:\n' + failures.join('\n'))
  process.exitCode = 1
}
