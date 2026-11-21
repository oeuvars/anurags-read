import type { Verdict } from '../../src/posts/types'

export const NARRATION_CONFIG = {
  model: 'claude-opus-5-5',
  // Rewriting into prose needs little reasoning, and Opus 5.5 can't turn thinking off.
  effort: 'low',
  maxTokens: 16000,
  concurrency: 4,
  maxRetries: 4,
  postsPath: 'data/posts.json',
  outPath: 'data/narrations.json',
  rulesPath: 'pipeline/narration-rules.md',
  // Without post ids, only these posts get a narration, and so audio.
  verdicts: ['Must read'] as readonly Verdict[],
} as const

export const SPEECH_CONFIG = {
  endpoint: 'https://api.fish.audio/v1/tts',
  // s2.1-pro-free costs nothing under fair-use limits; s2.1-pro is $15 per million bytes of text.
  model: 's2.1-pro-free',
  // The Fish Audio voice model the user picked, for private listening only.
  voiceId: '10bfffe4ca9945c980bbe7d7db589fbf',
  mp3Bitrate: 64,
  // Long scripts: the largest chunks and the stable latency mode give the steadiest delivery.
  chunkLength: 300,
  latency: 'normal',
  concurrency: 2,
  outDir: 'data/audio',
} as const

export const AUDIO_CONFIG = {
  bucket: 'anurags-read-audio',
  dir: 'data/audio',
  // Maps each post id to its object key in the bucket, so the site can find a post's audio.
  manifestPath: 'data/audio.json',
} as const
