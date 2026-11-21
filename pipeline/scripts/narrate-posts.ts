/**
 * Rewrite each post's breakdown as a script for text-to-speech, following pipeline/narration-rules.md.
 *
 * A post is narrated again only when its breakdown, the rules or the model settings change, so
 * reruns cost nothing for posts already done. Needs ANTHROPIC_API_KEY or an `ant auth login` profile.
 * Without post ids it narrates the posts whose verdict is in NARRATION_CONFIG.verdicts.
 * Usage: bun run narrate [post id ...]
 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import Anthropic from '@anthropic-ai/sdk'
import type { Post } from '../../src/posts/types'
import { NARRATION_CONFIG } from './constants'

const ids = new Set(process.argv.slice(2))
const rules = readFileSync(NARRATION_CONFIG.rulesPath, 'utf8')
const posts: Post[] = JSON.parse(readFileSync(NARRATION_CONFIG.postsPath, 'utf8'))
const narrations: Record<string, { hash: string; script: string }> = existsSync(NARRATION_CONFIG.outPath)
  ? JSON.parse(readFileSync(NARRATION_CONFIG.outPath, 'utf8'))
  : {}

const unknown = [...ids].filter((id) => !posts.some((post) => post.id === id))
if (unknown.length > 0) throw new Error(`Unknown post ids: ${unknown.join(', ')}`)

const queue = posts
  .filter((post) => (ids.size === 0 ? NARRATION_CONFIG.verdicts.includes(post.verdict) : ids.has(post.id)))
  .filter((post) => post.deep || post.brief)
  .map((post) => {
    const input = JSON.stringify({
      title: post.title,
      company: post.company,
      summary: post.summary,
      ...(post.deep ? { deep: post.deep } : { brief: post.brief }),
    })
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
  narrations[id] = { hash, script }
  // Written after every post so an interrupted run keeps what it finished. Sorted keys keep diffs small.
  const sorted = Object.entries(narrations).toSorted(([a], [b]) => a.localeCompare(b))
  writeFileSync(NARRATION_CONFIG.outPath, JSON.stringify(Object.fromEntries(sorted), null, 1))
  done += 1
  console.log(`${done}/${total}`, id, script.split(/\s+/).length, 'words')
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
