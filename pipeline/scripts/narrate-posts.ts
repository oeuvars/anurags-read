/**
 * Turn each post's article page into a narration script: the page text in page order, told the way
 * pipeline/narration-rules.md describes. Opus writes the whole post, then reviews it against the page and fixes what
 * it flags. Every page word must survive in order; a paragraph that keeps failing that check is read as the page has it.
 *
 * Covers posts scoring at least NARRATION_CONFIG.minScore, or the post ids given. A post is narrated again only
 * when its page text, the rules or the model settings change. Runs on the Claude Code subscription the `claude` CLI
 * is logged in with. Usage: bun run narrate [post id ...]
 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { $ } from 'bun'
import { z } from 'zod'
import { PostParser } from '../../src/posts/catalog/post-parser'
import type { Post } from '../../src/posts/types'
import { NARRATION_CONFIG } from './constants'

const ids = new Set(process.argv.slice(2))
const { writer, review } = NARRATION_CONFIG
const rules = readFileSync(NARRATION_CONFIG.rulesPath, 'utf8')
const reviewRules = readFileSync(NARRATION_CONFIG.review.rulesPath, 'utf8')
// The page's own parser, so older documents' shapes read the same here as on the page.
const posts = new PostParser().parseAll({ raw: JSON.parse(readFileSync(NARRATION_CONFIG.postsPath, 'utf8')), audio: {} })
const narrations: Record<string, { hash: string; script: string }> = existsSync(NARRATION_CONFIG.outPath)
  ? JSON.parse(readFileSync(NARRATION_CONFIG.outPath, 'utf8'))
  : {}

const unknown = [...ids].filter((id) => !posts.some((post) => post.id === id))
if (unknown.length > 0) throw new Error(`Unknown post ids: ${unknown.join(', ')}`)

// Headings, names and table cells carry no full stop on the page; the voice needs one to pause after them. Quotes and
// brackets go: the voice engine reads square brackets as directions, and code such as map[string] holds them.
const sentence = (text: string) => {
  const clean = text.replace(/["“”<>]/g, '').replace(/[[\]]/g, ' ').replace(/\s+/g, ' ').trim()
  return /[.?!]$/.test(clean) ? clean : `${clean}.`
}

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
    // The code says the title itself, so a rewrite can't rephrase it; the writer starts from the why after it.
    const title = sentence(post.title.replace(/\s*[—–]\s*/g, ', '))
    const why = post.why ? sentence(post.why) : ''
    const hash = createHash('sha256')
      .update(JSON.stringify({ rules, reviewRules, writer, review, title, input }))
      .digest('hex')
    return { id: post.id, title, why, input, hash }
  })
  .filter((job) => narrations[job.id]?.hash !== job.hash)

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

// The CLI runs on the Claude Code subscription it is logged in with. Bun loads ANTHROPIC_API_KEY from .env, and a
// CLI that inherits it bills the API instead.
const subscriptionEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) => key !== 'ANTHROPIC_API_KEY'))

/** One `claude -p` request with no tools, session or settings, whose reply must match `schema`. */
const ask = async <Reply extends z.ZodType>({
  model,
  effort,
  system,
  prompt,
  schema,
}: {
  model: string
  effort: string
  system: string
  prompt: string
  schema: Reply
}): Promise<z.infer<Reply>> => {
  // The CLI's validator knows draft 7, not the 2020-12 draft zod targets by default.
  const json = JSON.stringify(z.toJSONSchema(schema, { target: 'draft-7' }))
  const output = await $`claude -p --model ${model} --effort ${effort} --output-format json --json-schema ${json} --system-prompt ${system} --tools ${''} --no-session-persistence --strict-mcp-config --setting-sources ${''} < ${new Response(prompt)}`
    .env(subscriptionEnv)
    .quiet()
  // What `claude -p --output-format json` prints; structured_output holds the reply that matched the schema.
  const run = z
    .object({ is_error: z.boolean(), result: z.string().optional(), structured_output: schema.nullish() })
    .parse(JSON.parse(output.stdout.toString()))
  if (run.is_error || !run.structured_output) throw new Error(`claude -p failed: ${run.result ?? 'no structured output'}`)
  return run.structured_output
}

const numbered = (paragraphs: { number: number; text: string }[]) =>
  paragraphs.map(({ number, text }) => `${number}. ${text}`).join('\n\n')

const Written = z.object({ paragraphs: z.array(z.object({ number: z.number().int(), text: z.string() })) })

/**
 * The page's paragraphs in the narrator's voice, keyed by index. Opus writes them all in one request, so the post
 * reads as one story; paragraphs that fail the checks go back with what failed, up to `attempts` rounds.
 */
const writePost = async (page: string[]) => {
  const write = async (todo: { index: number; notes: string }[], left: number): Promise<Map<number, string>> => {
    const prompt = `<page>\n${numbered(todo.map(({ index }) => ({ number: index + 1, text: page[index] })))}\n</page>${
      todo.some(({ notes }) => notes) ? `\n\nYour last version of these paragraphs failed a check:\n${todo.map(({ index, notes }) => `${index + 1}. ${notes}`).join('\n')}` : ''
    }`
    const { paragraphs } = await ask({ ...writer, system: rules, prompt, schema: Written })
    const results = todo.map(({ index }) => {
      const text = paragraphs.find(({ number }) => number === index + 1)?.text ?? ''
      return { index, text, problem: text ? problemIn({ script: text, paragraph: page[index] }) : 'missing from the reply' }
    })
    const passed = new Map(results.flatMap(({ index, text, problem }) => (problem ? [] : [[index, text] as const])))
    const failed = results.flatMap(({ index, problem }) => (problem ? [{ index, notes: problem }] : []))
    if (failed.length === 0 || left <= 1) {
      failed.forEach(({ index, notes }) => console.log(`  read plain: paragraph ${index + 1}, ${notes}`))
      return passed
    }
    return new Map([...passed, ...(await write(failed, left - 1))])
  }
  return write(page.map((_, index) => ({ index, notes: '' })), NARRATION_CONFIG.attempts)
}

const Review = z.object({
  problems: z.array(z.object({ paragraph: z.number().int(), issue: z.string(), fixed: z.string() })),
})

const narrate = async ({ id, title, why, input, hash }: (typeof queue)[number]) => {
  // The first paragraph the writer and the reviewer see is the why alone; the spoken title goes in front at the end.
  const page = [why || title, ...input.split('\n\n').slice(1)]
  const written = await writePost(page)
  const drafts = page.map((paragraph, i) => written.get(i) ?? paragraph)

  // Opus reads the whole draft against the page, fixes what it flags and voices paragraphs the writer couldn't. A
  // fix that fails the same checks leaves that paragraph as the page has it.
  const unvoiced = page.flatMap((_, i) => (written.has(i) ? [] : [i + 1]))
  const { problems } = await ask({
    ...review,
    system: reviewRules,
    prompt: `<page>\n${numbered(page.map((text, i) => ({ number: i + 1, text })))}\n</page>\n<script>\n${numbered(drafts.map((text, i) => ({ number: i + 1, text })))}\n</script>\nUnvoiced: ${unvoiced.join(', ') || 'none'}`,
    schema: Review,
  })
  const reviewed = drafts.map((draft, i) => {
    const flag = problems.find(({ paragraph }) => paragraph === i + 1)
    if (!flag) return draft
    const problem = problemIn({ script: flag.fixed, paragraph: page[i] })
    console.log(`  ${id} paragraph ${i + 1}: ${flag.issue}${problem ? ` Fix rejected, ${problem}.` : ''}`)
    return problem ? draft : flag.fixed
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
