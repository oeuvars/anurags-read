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
import { $ } from 'bun'
import { z } from 'zod'
import { PostParser } from '../../src/posts/catalog/post-parser'
import type { Post } from '../../src/posts/types'
import { NARRATION_CONFIG } from './constants'

const ids = new Set(process.argv.slice(2))
const { model, effort, groupChars, reactions, review, reactingSections } = NARRATION_CONFIG
const rules = readFileSync(NARRATION_CONFIG.rulesPath, 'utf8')
const reviewRules = readFileSync(NARRATION_CONFIG.review.rulesPath, 'utf8')
// The page's own parser, so older documents' shapes read the same here as on the page.
const posts = new PostParser().parseAll({ raw: JSON.parse(readFileSync(NARRATION_CONFIG.postsPath, 'utf8')), audio: {} })
const narrations: Record<string, { hash: string; script: string }> = existsSync(NARRATION_CONFIG.outPath)
  ? JSON.parse(readFileSync(NARRATION_CONFIG.outPath, 'utf8'))
  : {}

const unknown = [...ids].filter((id) => !posts.some((post) => post.id === id))
if (unknown.length > 0) throw new Error(`Unknown post ids: ${unknown.join(', ')}`)

// Headings, names and table cells carry no full stop on the page; the voice needs one to pause after them.
const sentence = (text: string) => (/[.?!]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`)

const ordinal = (i: number) => NARRATION_CONFIG.ordinals[i] ?? `number ${i + 1}`

/**
 * The article page as paragraphs: the header, then one per section under its heading, in the order
 * src/routes/posts.$postId.tsx shows them. Empty sections drop out, as they do on the page.
 */
const pageText = ({ title, why, summary, deep, brief }: Post) => {
  const sections: [string, string[]][] = deep?.architecture.length
    ? [
        ['Context', deep.context],
        ['Architecture', deep.architecture],
        // The page labels these M1 and D1 in a table; a speaker says "the first one".
        ['Mechanisms', deep.mechanisms.flatMap((m, i) => [`The ${ordinal(i)} one is ${m.name}`, ...m.detail])],
        [
          'Design decisions',
          deep.decisions.flatMap((d, i) => [
            // Choices are noun phrases or verb phrases; "rather than" reads right with either.
            `The ${ordinal(i)} decision, ${d.choice.replace(/\.$/, '')}${d.rejected ? `, rather than ${d.rejected.replace(/\.$/, '')}` : ''}`,
            d.why,
          ]),
        ],
        ['Key numbers', deep.numbers],
        ['Failures and limits', deep.failures],
        ['Lessons you can use', deep.lessons],
        // Most meanings already name their term, and saying the bare term first sounds like reading a table.
        [
          'Glossary',
          deep.glossary.flatMap((g) => (g.meaning.toLowerCase().includes(g.term.toLowerCase()) ? [g.meaning] : [g.term, g.meaning])),
        ],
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
    // Haiku kept rephrasing titles, so the code speaks the title itself and Haiku only gets the why after it.
    const title = sentence(post.title.replace(/\s*[—–]\s*/g, ', '))
    const why = post.why ? sentence(post.why) : ''
    const hash = createHash('sha256')
      .update(JSON.stringify({ rules, reviewRules, model, effort, groupChars, reactions, reactingSections, review, title, input }))
      .digest('hex')
    return { id: post.id, title, why, input, hash }
  })
  .filter((job) => narrations[job.id]?.hash !== job.hash)

const client = new Anthropic({ maxRetries: NARRATION_CONFIG.maxRetries })
const total = queue.length
const failures: string[] = []
let done = 0

/** What is wrong with a voiced paragraph, or null when it passes every check against its page text. */
const problemIn = ({ script, paragraph }: { script: string; paragraph: string }) => {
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
  if (missing.some((word) => !(loose as readonly string[]).includes(word)) || missing.length > max) {
    return `dropped page words: ${missing.slice(0, 8).join(', ')}`
  }
  // Real stumbles repeat one or two words. A longer repeat echoes a finished phrase, unless the page itself has it.
  const page = words(paragraph).join(' ')
  const echoes = spoken.flatMap((_, i) =>
    [3, 4, 5, 6, 7, 8].flatMap((n) => {
      const chunk = spoken.slice(i, i + n).join(' ')
      const echoed = i + 2 * n <= spoken.length && spoken.slice(i + n, i + 2 * n).join(' ') === chunk
      return echoed && !page.includes(`${chunk} ${chunk}`) ? [chunk] : []
    }),
  )
  if (echoes.length > 0) return `echoed phrases: ${echoes.slice(0, 4).join(' | ')}`
  // The voice would read out anything but its three tags, and stumbles on quotation marks.
  if (/[<>"“”]|\[(?!(?:chuckle|pause|thinking)\])/.test(script)) return 'markup the voice would read out'
  return null
}

/** One stretch of page text in the narrator's voice, from Haiku, or an error when it fails a check. */
const rewrite = async ({ paragraph, reaction }: { paragraph: string; reaction: string }) => {
  const response = await client.messages.create({
    model,
    max_tokens: NARRATION_CONFIG.maxTokens,
    thinking: { type: 'disabled' },
    output_config: { effort },
    system: rules,
    messages: [{ role: 'user', content: `<page>\n${paragraph}\n</page>\nReaction line: ${reaction}` }],
  })
  if (response.stop_reason !== 'end_turn') throw new Error(`stopped with ${response.stop_reason}`)
  const script = response.content
    .flatMap((block) => (block.type === 'text' ? [block.text] : []))
    .join('')
    .trim()
  const problem = problemIn({ script, paragraph })
  if (problem) throw new Error(problem)
  return script
}

// Small requests keep one slip from costing a whole paragraph. A group that keeps failing is read as the page has it.
const voice = ({ paragraph, reaction }: { paragraph: string; reaction: string }, left: number = NARRATION_CONFIG.attempts): Promise<string | null> =>
  rewrite({ paragraph, reaction }).catch((error) => {
    if (left > 1) return voice({ paragraph, reaction }, left - 1)
    console.log(`  read plain: "${paragraph.slice(0, 50)}…", ${error instanceof Error ? error.message : error}`)
    return null
  })

/** A paragraph cut at sentence ends into groups of about groupChars, the size Haiku rewrites reliably. */
const groupsOf = (paragraph: string) =>
  paragraph
    .split(/(?<=[.?!])\s+(?=[A-Z0-9])/)
    .reduce<string[]>((groups, line) => {
      const last = groups.at(-1)
      return last !== undefined && last.length + line.length < groupChars
        ? [...groups.slice(0, -1), `${last} ${line}`]
        : [...groups, line]
    }, [])

/** One page paragraph in the narrator's voice, its groups written in parallel. */
const voiceParagraph = async ({ paragraph, reaction }: { paragraph: string; reaction: string }) => {
  const groups = groupsOf(paragraph)
  // Only a paragraph's last group gets the reaction, so a paragraph reacts at most once.
  const voiced = await Promise.all(
    groups.map((group, g) => voice({ paragraph: group, reaction: g === groups.length - 1 ? reaction : 'none' })),
  )
  return { text: voiced.map((text, g) => text ?? groups[g]).join(' '), unvoiced: voiced.includes(null) }
}

const Review = z.object({
  problems: z.array(z.object({ paragraph: z.number().int(), issue: z.string(), fixed: z.string() })),
})
// What `claude -p --output-format json` prints; structured_output holds the reply that matched the schema.
const ReviewRun = z.object({ is_error: z.boolean(), result: z.string().optional(), structured_output: Review.nullish() })
// The CLI's validator knows draft 7, not the 2020-12 draft zod targets by default.
const reviewSchema = JSON.stringify(z.toJSONSchema(Review, { target: 'draft-7' }))
// The review runs on the Claude Code subscription the CLI is logged in with. Bun loads ANTHROPIC_API_KEY from .env,
// and a CLI that inherits it bills the API instead.
const subscriptionEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) => key !== 'ANTHROPIC_API_KEY'))

const numbered = (paragraphs: string[]) => paragraphs.map((text, i) => `${i + 1}. ${text}`).join('\n\n')

/** Opus's verdict on each script paragraph it flags, with its own fixed version, keyed by paragraph index. */
const reviewScript = async ({ page, script, unvoiced }: { page: string[]; script: string[]; unvoiced: number[] }) => {
  const prompt = `<page>\n${numbered(page)}\n</page>\n<script>\n${numbered(script)}\n</script>\nUnvoiced: ${unvoiced.map((i) => i + 1).join(', ') || 'none'}`
  const output = await $`claude -p --model ${review.model} --effort ${review.effort} --output-format json --json-schema ${reviewSchema} --system-prompt ${reviewRules} --tools ${''} --no-session-persistence --strict-mcp-config --setting-sources ${''} < ${new Response(prompt)}`
    .env(subscriptionEnv)
    .quiet()
  const run = ReviewRun.parse(JSON.parse(output.stdout.toString()))
  if (run.is_error || !run.structured_output) throw new Error(`review failed: ${run.result ?? 'no structured output'}`)
  return new Map(run.structured_output.problems.map(({ paragraph, issue, fixed }) => [paragraph - 1, { issue, fixed }]))
}

const narrate = async ({ id, title, why, input, hash }: (typeof queue)[number]) => {
  // The first paragraph Haiku and the reviewer see is the why alone; the spoken title goes in front of it at the end.
  const page = [why || title, ...input.split('\n\n').slice(1)]
  // Each post starts at a different point in the reaction pool, taken from its id, so posts don't all open alike.
  const offset = parseInt(createHash('sha256').update(id).digest('hex').slice(0, 8), 16)
  const reactionFor = (i: number) =>
    i === 0 || reactingSections.some((heading) => page[i].startsWith(`${heading}.`))
      ? reactions[(offset + i) % reactions.length]
      : 'none'

  const drafts = await Promise.all(page.map((paragraph, i) => voiceParagraph({ paragraph, reaction: reactionFor(i) })))
  // Opus reads the whole draft against the page, fixes what it flags and voices the stretches Haiku couldn't. A fix
  // that fails the same checks as Haiku's drafts leaves that paragraph as the page has it.
  const flagged = await reviewScript({
    page,
    script: drafts.map((draft) => draft.text),
    unvoiced: drafts.flatMap((draft, i) => (draft.unvoiced ? [i] : [])),
  })
  const reviewed = drafts.map((draft, i) => {
    const flag = flagged.get(i)
    if (!flag) return draft.text
    const problem = problemIn({ script: flag.fixed, paragraph: page[i] })
    console.log(`  ${id} paragraph ${i + 1}: ${flag.issue}${problem ? ` Fix rejected, ${problem}; read plain.` : ''}`)
    return problem ? page[i] : flag.fixed
  })
  const script = reviewed.map((text, i) => (i === 0 && why ? `So, this one is ${title} ${text}` : text)).join('\n\n')
  const plain = reviewed.filter((text, i) => text === page[i]).length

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
