/**
 * Copy the posts from the artifact database the daily scoring task writes into data/posts.json.
 *
 * Only a Claude session can read that database, so a `claude -p` session exports it into a temporary directory. Posts
 * are never deleted, so an export with fewer posts than data/posts.json is incomplete and fails without writing.
 * Runs on the Claude Code subscription the `claude` CLI is logged in with. Usage: bun run sync-posts
 */
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { $ } from 'bun'
import { POSTS_PATH, SYNC_CONFIG } from './constants'

// The CLI only saves inside its working directory, so it runs in the export directory.
const dir = mkdtempSync(join(tmpdir(), 'posts-'))
const prompt = `Load the ArtifactData tool with ToolSearch query select:ArtifactData. Call ArtifactData action list, url ${SYNC_CONFIG.artifactUrl}, collection posts, query.limit 1000, out_dir ${dir}. While a result returns next_cursor, call it again with query.cursor set to that value and the same out_dir. Reply with only DONE, or the exact error text if a call failed.`
// A CLI that inherits ANTHROPIC_API_KEY from the shell bills the API instead of the subscription.
const subscriptionEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) => key !== 'ANTHROPIC_API_KEY'))
const reply = await $`claude -p --model ${SYNC_CONFIG.model} --no-session-persistence --permission-mode acceptEdits --allowedTools ToolSearch,ArtifactData -- ${prompt}`
  .cwd(dir)
  // Headless sessions leave the artifact tools off unless this is set.
  .env({ ...subscriptionEnv, CLAUDE_CODE_ARTIFACT: '1' })
  .text()
// The CLI can print notices first; the model's reply is the last line.
if (reply.trim().split('\n').at(-1) !== 'DONE') throw new Error(`Export failed: ${reply.trim()}`)

const exported = join(dir, 'posts')
const posts = readdirSync(exported)
  .filter((name) => name.endsWith('.json'))
  .toSorted()
  .map((name) => ({ id: basename(name, '.json'), ...JSON.parse(readFileSync(join(exported, name), 'utf8')) }))
  .toSorted((a, b) => Number(b.score) - Number(a.score) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))

const previous: unknown[] = JSON.parse(readFileSync(POSTS_PATH, 'utf8'))
if (posts.length < previous.length) throw new Error(`Export has ${posts.length} posts, data/posts.json has ${previous.length}`)

writeFileSync(POSTS_PATH, JSON.stringify(posts, null, 1))
console.log(posts.length, 'posts,', posts.length - previous.length, 'added')
