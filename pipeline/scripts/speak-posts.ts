/**
 * Render each script in data/narrations.json to speech with Fish Audio.
 *
 * Writes data/audio/<post id>.<hash>.mp3, where the hash covers the script and the speech settings,
 * so a post is rendered again only when one of them changes. Needs FISH_API_KEY.
 * Usage: bun run speak [post id ...]
 */
import { createHash } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { NARRATION_CONFIG, SPEECH_CONFIG } from './constants'

const apiKey = process.env.FISH_API_KEY
if (!apiKey) throw new Error('Set FISH_API_KEY')

const ids = new Set(process.argv.slice(2))
const narrations: Record<string, { hash: string; script: string }> = JSON.parse(
  readFileSync(NARRATION_CONFIG.outPath, 'utf8'),
)

const unknown = [...ids].filter((id) => !(id in narrations))
if (unknown.length > 0) throw new Error(`No narration for: ${unknown.join(', ')}`)

mkdirSync(SPEECH_CONFIG.outDir, { recursive: true })
const rendered = new Set(readdirSync(SPEECH_CONFIG.outDir))

const queue = Object.entries(narrations)
  .filter(([id]) => ids.size === 0 || ids.has(id))
  .map(([id, { script }]) => {
    const hash = createHash('sha256').update(JSON.stringify({ script, SPEECH_CONFIG })).digest('hex').slice(0, 12)
    return { id, script, file: `${id}.${hash}.mp3` }
  })
  .filter((job) => !rendered.has(job.file))

const total = queue.length
const failures: string[] = []
let done = 0

const speak = async ({ id, script, file }: (typeof queue)[number]) => {
  const response = await fetch(SPEECH_CONFIG.endpoint, {
    method: 'POST',
    headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json', model: SPEECH_CONFIG.model },
    body: JSON.stringify({
      text: script,
      reference_id: SPEECH_CONFIG.voiceId,
      format: 'mp3',
      mp3_bitrate: SPEECH_CONFIG.mp3Bitrate,
      chunk_length: SPEECH_CONFIG.chunkLength,
      latency: SPEECH_CONFIG.latency,
    }),
  })
  if (!response.ok) throw new Error(`${response.status} ${await response.text()}`)

  writeFileSync(join(SPEECH_CONFIG.outDir, file), new Uint8Array(await response.arrayBuffer()))
  // Remove renders of this post's older script or settings.
  readdirSync(SPEECH_CONFIG.outDir)
    .filter((name) => name.startsWith(`${id}.`) && name !== file)
    .forEach((name) => rmSync(join(SPEECH_CONFIG.outDir, name)))
  done += 1
  console.log(`${done}/${total}`, id)
}

const work = async (): Promise<void> => {
  const job = queue.shift()
  if (!job) return
  await speak(job).catch((error) => failures.push(`${job.id}: ${error instanceof Error ? error.message : error}`))
  return work()
}

console.log(total, 'posts to speak')
await Promise.all(Array.from({ length: SPEECH_CONFIG.concurrency }, work))

if (failures.length > 0) {
  console.error(failures.length, 'failed:\n' + failures.join('\n'))
  process.exitCode = 1
}
