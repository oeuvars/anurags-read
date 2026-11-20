/**
 * Render each script in data/narrations.json to speech with ElevenLabs.
 *
 * Writes data/audio/<post id>.<hash>.mp3, where the hash covers the script and the speech settings,
 * so a post is rendered again only when one of them changes. The SDK reads ELEVENLABS_API_KEY,
 * which Bun loads from .env.local.
 * Usage: bun run speak [post id ...]
 */
import { createHash } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ElevenLabsClient } from '@elevenlabs/elevenlabs-js'
import { NARRATION_CONFIG, SPEECH_CONFIG } from './constants'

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

const client = new ElevenLabsClient()
const total = queue.length
const failures: string[] = []
let done = 0

const speak = async ({ id, script, file }: (typeof queue)[number]) => {
  const paragraphs = script
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
  const parts: Uint8Array[] = []
  // One request per paragraph keeps each under the model's text limit. Passing the neighbouring
  // paragraphs as context keeps the tone even across the joins. MP3 frames concatenate cleanly.
  for (const [index, text] of paragraphs.entries()) {
    const audio = await client.textToSpeech.convert(SPEECH_CONFIG.voiceId, {
      text,
      modelId: SPEECH_CONFIG.modelId,
      outputFormat: SPEECH_CONFIG.outputFormat,
      applyTextNormalization: 'on',
      previousText: paragraphs[index - 1],
      nextText: paragraphs[index + 1],
    })
    parts.push(new Uint8Array(await new Response(audio).arrayBuffer()))
  }

  writeFileSync(join(SPEECH_CONFIG.outDir, file), Buffer.concat(parts))
  // Remove renders of this post's older script or settings.
  readdirSync(SPEECH_CONFIG.outDir)
    .filter((name) => name.startsWith(`${id}.`) && name !== file)
    .forEach((name) => rmSync(join(SPEECH_CONFIG.outDir, name)))
  done += 1
  console.log(`${done}/${total}`, id, script.length, 'characters')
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
