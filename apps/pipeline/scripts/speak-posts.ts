/**
 * Render each script in data/narrations.json to speech with Fish Audio.
 *
 * Writes data/audio/<post id>.<hash>.mp3, where the hash covers the script and the render settings, so a post is
 * rendered again only when one of them changes. Needs FISH_API_KEY and ffmpeg.
 * Usage: bun run speak [post id ...]
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { $ } from 'bun'
import { AUDIO_CONFIG, NARRATION_CONFIG, SPEECH_CONFIG, fromApps } from './constants'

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
// Renders stay out of git, so a fresh checkout has none on disk; the manifest says which are already uploaded.
const uploaded: Record<string, string> = existsSync(AUDIO_CONFIG.manifestPath)
  ? JSON.parse(readFileSync(AUDIO_CONFIG.manifestPath, 'utf8'))
  : {}

const queue = Object.entries(narrations)
  .filter(([id]) => ids.size === 0 || ids.has(id))
  .map(([id, { script }]) => {
    const hash = createHash('sha256')
      .update(JSON.stringify({ script, render: SPEECH_CONFIG.render }))
      .digest('hex')
      .slice(0, 12)
    return { id, script, file: `${id}.${hash}.mp3` }
  })
  .filter((job) => !rendered.has(job.file) && uploaded[job.id] !== job.file)

const total = queue.length
const failures: string[] = []
let done = 0

const speak = async ({ id, script, file }: (typeof queue)[number]) => {
  const { model, voiceId, chunkLength, latency, temperature, topP, speed, styleTag, mp3Bitrate, seam, roomTone, music } =
    SPEECH_CONFIG.render
  const text = script
    .split('\n\n')
    .map((paragraph) => `${styleTag} ${paragraph}`)
    .join('\n\n')
  const response = await fetch(SPEECH_CONFIG.endpoint, {
    method: 'POST',
    headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json', model },
    body: JSON.stringify({
      text,
      reference_id: voiceId,
      format: 'wav',
      chunk_length: chunkLength,
      latency,
      temperature,
      top_p: topP,
      prosody: { speed },
    }),
  })
  if (!response.ok) throw new Error(`${response.status} ${await response.text()}`)

  // Fish returns WAV so the seams are shortened before the only lossy encode.
  const wav = join(SPEECH_CONFIG.outDir, `${id}.wav`)
  writeFileSync(wav, new Uint8Array(await response.arrayBuffer()))
  const detected = await $`ffmpeg -hide_banner -nostats -i ${wav} -af silencedetect=noise=${seam.noiseDb}dB:d=${seam.minSeconds} -f null -`.quiet()
  const log = detected.stderr.toString()
  const ends = [...log.matchAll(/silence_end: ([\d.]+)/g)].map((match) => match[1])
  // A span still open at the end of the file has no silence_end, so it runs to the end.
  const cuts = [...log.matchAll(/silence_start: ([\d.]+)/g)].map(
    (match, i) => `between(t,${Number(match[1]) + seam.keepSeconds},${ends[i] ?? 1e9})`,
  )
  const voice = cuts.length > 0 ? `aselect='not(${cuts.join('+')})',asetpts=N/SR/TB` : 'anull'
  const filter = `[0:a]aformat=sample_rates=44100:channel_layouts=mono,${voice}[voice];anoisesrc=color=pink:amplitude=${roomTone}:sample_rate=44100,aformat=channel_layouts=mono[room];[voice][room]amix=inputs=2:duration=first:normalize=0`
  const voiced = join(SPEECH_CONFIG.outDir, `${id}.voice.wav`)
  await $`ffmpeg -hide_banner -loglevel error -y -i ${wav} -filter_complex ${filter} ${voiced}`

  // The backing track loops under the voice, which starts after an intro and leaves an outro, and dips while he
  // speaks. Its fade-out needs the finished length, so the voice is measured first.
  const probe = await $`ffprobe -v error -show_entries format=duration -of csv=p=0 ${voiced}`.quiet()
  const length = Number(probe.stdout.toString()) + music.introSeconds + music.outroSeconds
  const { duck } = music
  const mix = [
    `[0:a]adelay=${music.introSeconds * 1000},apad=pad_dur=${music.outroSeconds},asplit=2[voice][key]`,
    `[1:a]aformat=sample_rates=44100:channel_layouts=mono,volume=${music.volumeDb}dB,afade=t=in:d=${music.fadeSeconds},afade=t=out:st=${length - music.fadeSeconds}:d=${music.fadeSeconds}[bed]`,
    `[bed][key]sidechaincompress=threshold=${duck.threshold}:ratio=${duck.ratio}:attack=${duck.attackMs}:release=${duck.releaseMs}[ducked]`,
    '[voice][ducked]amix=inputs=2:duration=first:normalize=0',
  ].join(';')
  await $`ffmpeg -hide_banner -loglevel error -y -i ${voiced} -stream_loop -1 -i ${fromApps(music.path)} -filter_complex ${mix} -c:a libmp3lame -b:a ${mp3Bitrate}k ${join(SPEECH_CONFIG.outDir, file)}`
  rmSync(voiced)
  rmSync(wav)

  // Remove renders of this post's older page text or settings.
  readdirSync(SPEECH_CONFIG.outDir)
    .filter((name) => name.startsWith(`${id}.`) && name !== file)
    .forEach((name) => rmSync(join(SPEECH_CONFIG.outDir, name)))
  done += 1
  console.log(`${done}/${total}`, id, cuts.length, 'seams shortened')
}

const work = async (): Promise<void> => {
  const job = queue.shift()
  if (!job) return
  await speak(job).catch((error) => failures.push(`${job.id}: ${error instanceof Error ? error.message : error}`))
  return work()
}

console.log(total, 'posts to speak')
const musicPath = fromApps(SPEECH_CONFIG.render.music.path)
if (total > 0 && !existsSync(musicPath)) {
  mkdirSync(dirname(musicPath), { recursive: true })
  await $`bunx cf r2 objects get ${basename(musicPath)} --bucket-name ${SPEECH_CONFIG.musicBucket} --quiet > ${musicPath}`
}
await Promise.all(Array.from({ length: SPEECH_CONFIG.concurrency }, work))

if (failures.length > 0) {
  console.error(failures.length, 'failed:\n' + failures.join('\n'))
  process.exitCode = 1
}
