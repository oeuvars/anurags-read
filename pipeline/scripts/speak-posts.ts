/**
 * Read each post's article page aloud with Fish Audio, word for word: the title and why, then every breakdown
 * section in the order src/routes/posts.$postId.tsx shows them, each introduced by its heading.
 *
 * Covers posts scoring at least SPEECH_CONFIG.minScore, or the post ids given. Writes
 * data/audio/<post id>.<hash>.mp3, where the hash covers the script and the render settings, so a post is
 * rendered again only when its page text or those settings change. Needs FISH_API_KEY and ffmpeg.
 * Usage: bun run speak [post id ...]
 */
import { createHash } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { $ } from 'bun'
import { PostParser } from '../../src/posts/catalog/post-parser'
import type { Post } from '../../src/posts/types'
import { SPEECH_CONFIG } from './constants'

const apiKey = process.env.FISH_API_KEY
if (!apiKey) throw new Error('Set FISH_API_KEY')

const ids = new Set(process.argv.slice(2))
// The page's own parser, so older documents' shapes read the same here as on the page.
const posts = new PostParser().parseAll({ raw: JSON.parse(readFileSync(SPEECH_CONFIG.postsPath, 'utf8')), audio: {} })

const unknown = [...ids].filter((id) => !posts.some((post) => post.id === id))
if (unknown.length > 0) throw new Error(`Unknown post ids: ${unknown.join(', ')}`)

// Headings, names and table cells carry no full stop on the page; the voice needs one to pause after them.
const sentence = (text: string) => (/[.?!]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`)

/** The page as paragraphs: the header, then one per section. Empty sections drop out, as they do on the page. */
const scriptFor = ({ title, why, summary, deep, brief }: Post) => {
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

mkdirSync(SPEECH_CONFIG.outDir, { recursive: true })
const rendered = new Set(readdirSync(SPEECH_CONFIG.outDir))

const queue = posts
  .filter((post) => (ids.size === 0 ? post.score >= SPEECH_CONFIG.minScore : ids.has(post.id)))
  .map((post) => {
    const script = scriptFor(post)
    const hash = createHash('sha256')
      .update(JSON.stringify({ script, render: SPEECH_CONFIG.render }))
      .digest('hex')
      .slice(0, 12)
    return { id: post.id, script, file: `${post.id}.${hash}.mp3` }
  })
  .filter((job) => !rendered.has(job.file))

const total = queue.length
const failures: string[] = []
let done = 0

const speak = async ({ id, script, file }: (typeof queue)[number]) => {
  const { model, voiceId, chunkLength, latency, mp3Bitrate, seam } = SPEECH_CONFIG.render
  const response = await fetch(SPEECH_CONFIG.endpoint, {
    method: 'POST',
    headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json', model },
    body: JSON.stringify({ text: script, reference_id: voiceId, format: 'wav', chunk_length: chunkLength, latency }),
  })
  if (!response.ok) throw new Error(`${response.status} ${await response.text()}`)

  // Fish returns WAV so the seams are cut before the only lossy encode.
  const wav = join(SPEECH_CONFIG.outDir, `${id}.wav`)
  writeFileSync(wav, new Uint8Array(await response.arrayBuffer()))
  const detected = await $`ffmpeg -hide_banner -nostats -i ${wav} -af silencedetect=noise=${seam.noiseDb}dB:d=${seam.minSeconds} -f null -`.quiet()
  const log = detected.stderr.toString()
  const ends = [...log.matchAll(/silence_end: ([\d.]+)/g)].map((match) => match[1])
  // A span still open at the end of the file has no silence_end, so it runs to the end.
  const cuts = [...log.matchAll(/silence_start: ([\d.]+)/g)].map((match, i) => `between(t,${match[1]},${ends[i] ?? 1e9})`)
  const filter = cuts.length > 0 ? `aselect='not(${cuts.join('+')})',asetpts=N/SR/TB` : 'anull'
  await $`ffmpeg -hide_banner -loglevel error -y -i ${wav} -af ${filter} -c:a libmp3lame -b:a ${mp3Bitrate}k ${join(SPEECH_CONFIG.outDir, file)}`
  rmSync(wav)

  // Remove renders of this post's older page text or settings.
  readdirSync(SPEECH_CONFIG.outDir)
    .filter((name) => name.startsWith(`${id}.`) && name !== file)
    .forEach((name) => rmSync(join(SPEECH_CONFIG.outDir, name)))
  done += 1
  console.log(`${done}/${total}`, id, cuts.length, 'seams cut')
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
