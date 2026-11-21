import { join } from 'node:path'

// Paths resolve from the repo root, so the scripts behave the same from any working directory.
const ROOT = join(import.meta.dir, '../../..')
const PIPELINE = join(import.meta.dir, '..')

export const POSTS_PATH = join(ROOT, 'data/posts.json')

/**
 * Resolves a path relative to apps/. Used for `review.rulesPath` and `render.music.path`: both strings go into the
 * narration and render hashes, so changing them narrates and renders every post again.
 */
export const fromApps = (path: string) => join(ROOT, 'apps', path)

export const NARRATION_CONFIG = {
  // Both run through `claude -p` on the Claude Code subscription, so `model` is a CLI model alias. Opus writes the
  // whole post at high effort, then reads its script back against the page at low effort and fixes what it flags.
  writer: { model: 'opus', effort: 'high' },
  review: { model: 'opus', effort: 'low', rulesPath: 'pipeline/narration-review.md' },
  // Posts written at once; each is two subscription requests or more.
  concurrency: 3,
  // Rounds of rewriting the paragraphs that fail the word check, before one is read as the page has it.
  attempts: 3,
  ordinals: ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'],
  // Speech reorders small words ("It then forwards" becomes "And then it forwards"). Up to this many of these
  // words may go missing from a paragraph; every other page word must survive in order.
  looseWords: {
    max: 3,
    words: ['a', 'an', 'the', 'and', 'then', 'so', 'it', 'its', 'is', 'was', 'with', 'also', 'that', 'this', 'to', 'of', 'in', 'on', 'for', 'as', 'has', 'have', 'they', 'which', 'but'],
  },
  postsPath: POSTS_PATH,
  outPath: join(ROOT, 'data/narrations.json'),
  rulesPath: join(PIPELINE, 'narration-rules.md'),
  // Without post ids, posts scoring at least this get a narration, and so audio: Skim, Worth reading and Must read.
  minScore: 5,
} as const

export const SYNC_CONFIG = {
  // The daily scoring task writes posts to this artifact's database, which only a Claude session can read.
  artifactUrl: 'https://claude.ai/artifact/MFvqd3gxfkeujswPEkvtXe',
  // One tool called in a paging loop, so the smallest model does it.
  model: 'haiku',
} as const

export const SPEECH_CONFIG = {
  endpoint: 'https://api.fish.audio/v1/tts',
  // Holds the backing track for machines without it, such as CI. A bucket of its own, since the site serves every key
  // in the audio bucket and the track's license forbids sharing the file.
  musicBucket: 'anurags-read-pipeline',
  concurrency: 2,
  outDir: join(ROOT, 'data/audio'),
  // Everything that changes how a render sounds. It goes into each file's hash, so changing it renders every post again.
  render: {
    // s2.1-pro-free costs nothing under fair-use limits until 2026-11-30; s2.1-pro is $15 per million bytes of text.
    model: 's2.1-pro-free',
    // The Fish Audio voice model the user picked, for private listening only.
    voiceId: '10bfffe4ca9945c980bbe7d7db589fbf',
    // Long scripts: the largest chunks and the stable latency mode give the steadiest delivery.
    chunkLength: 300,
    latency: 'normal',
    // Fish's defaults. Sampling at 0.8 with speed 0.95 made the voice sound hesitant and read.
    temperature: 0.7,
    topP: 0.7,
    speed: 1,
    // Fish S2 reads a square-bracket tag at the start of a line as a direction for that line, so every paragraph
    // opens with this one to get an interview delivery instead of a read one.
    styleTag: '[relaxed and conversational, narrating the story like a film voiceover, speaking his mind off the cuff]',
    mp3Bitrate: 64,
    // Fish joins its chunks with stretches of pure digital silence that sound like the audio cut out. Spans at least
    // this quiet and this long are shortened to keepSeconds, because a seam often holds the whole pause between
    // two sentences and cutting it out runs them together.
    seam: { noiseDb: -90, minSeconds: 0.1, keepSeconds: 0.3 },
    // Pink noise this loud (peak amplitude, 0 to 1) under the whole track, so kept seams sound like a quiet room
    // instead of dead air. 0.003 is about -64 dB RMS, just under the voice's own pauses.
    roomTone: 0.003,
    // A backing track under the narration, looped, ducked while he speaks. "Un giorno ti ricorderai" by Forgotten
    // Hero Records, Pixabay Content License (https://pixabay.com/music/folk-un-giorno-ti-ricorderai-387210/).
    // The file stays out of git, which the license asks for; download it again from that page into apps/ at this path.
    music: {
      path: 'pipeline/music/un-giorno-ti-ricorderai.mp3',
      volumeDb: -10,
      // How far the track dips while he speaks: sidechain compression keyed by the voice.
      duck: { threshold: 0.02, ratio: 4, attackMs: 60, releaseMs: 900 },
      introSeconds: 3,
      outroSeconds: 4,
      fadeSeconds: 3,
    },
  },
} as const

export const AUDIO_CONFIG = {
  bucket: 'anurags-read-audio',
  dir: join(ROOT, 'data/audio'),
  // Maps each post id to its object key in the bucket, so the site can find a post's audio.
  manifestPath: join(ROOT, 'data/audio.json'),
} as const
