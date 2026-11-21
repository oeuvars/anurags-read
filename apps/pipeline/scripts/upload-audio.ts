/**
 * Upload rendered audio in data/audio to the R2 bucket and record each post's object key in
 * data/audio.json. A post's previous object is deleted once its new render is uploaded.
 * Uses the cf CLI's login. Usage: bun run upload-audio
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { $ } from 'bun'
import { AUDIO_CONFIG } from './constants'

const manifest: Record<string, string> = existsSync(AUDIO_CONFIG.manifestPath)
  ? JSON.parse(readFileSync(AUDIO_CONFIG.manifestPath, 'utf8'))
  : {}

const uploads = readdirSync(AUDIO_CONFIG.dir)
  .filter((name) => name.endsWith('.mp3'))
  .map((key) => ({ id: key.slice(0, key.indexOf('.')), key }))
  .filter(({ id, key }) => manifest[id] !== key)

console.log(uploads.length, 'files to upload')
for (const [index, { id, key }] of uploads.entries()) {
  await $`bunx cf r2 objects put ${key} --bucket-name ${AUDIO_CONFIG.bucket} --file ${join(AUDIO_CONFIG.dir, key)} --content-type audio/mpeg --quiet`
  const previous = manifest[id]
  if (previous) await $`bunx cf r2 objects delete ${previous} --bucket-name ${AUDIO_CONFIG.bucket} --force --quiet`
  manifest[id] = key
  // Written after every upload so an interrupted run keeps what it finished.
  const sorted = Object.entries(manifest).toSorted(([a], [b]) => a.localeCompare(b))
  writeFileSync(AUDIO_CONFIG.manifestPath, JSON.stringify(Object.fromEntries(sorted), null, 1))
  console.log(`${index + 1}/${uploads.length}`, key)
}
