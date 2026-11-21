export const NARRATION_CONFIG = {
  model: 'claude-opus-5-5',
  // Adding speech habits to fixed text needs little reasoning, and Opus 5.5 can't turn thinking off.
  effort: 'low',
  maxTokens: 16000,
  concurrency: 4,
  maxRetries: 4,
  // Tries per post when the script check rejects Claude's output.
  attempts: 3,
  postsPath: 'data/posts.json',
  outPath: 'data/narrations.json',
  rulesPath: 'pipeline/narration-rules.md',
  // Without post ids, posts scoring at least this get a narration, and so audio: Skim, Worth reading and Must read.
  minScore: 5,
} as const

export const SPEECH_CONFIG = {
  endpoint: 'https://api.fish.audio/v1/tts',
  concurrency: 2,
  outDir: 'data/audio',
  // Everything that changes how a render sounds. It goes into each file's hash, so changing it renders every post again.
  render: {
    // s2.1-pro-free costs nothing under fair-use limits until 2026-11-30; s2.1-pro is $15 per million bytes of text.
    model: 's2.1-pro-free',
    // The Fish Audio voice model the user picked, for private listening only.
    voiceId: '10bfffe4ca9945c980bbe7d7db589fbf',
    // Long scripts: the largest chunks and the stable latency mode give the steadiest delivery.
    chunkLength: 300,
    latency: 'normal',
    mp3Bitrate: 64,
    // Fish joins its chunks with stretches of pure digital silence that sound like the audio cut out. Spans at least
    // this quiet and this long are shortened to keepSeconds, because a seam often holds the whole pause between
    // two sentences and cutting it out runs them together.
    seam: { noiseDb: -90, minSeconds: 0.1, keepSeconds: 0.3 },
    // Pink noise this loud (peak amplitude, 0 to 1) under the whole track, so kept seams sound like a quiet room
    // instead of dead air. 0.006 is about -58 dB RMS, the level of the voice's own pauses.
    roomTone: 0.006,
  },
} as const

export const AUDIO_CONFIG = {
  bucket: 'anurags-read-audio',
  dir: 'data/audio',
  // Maps each post id to its object key in the bucket, so the site can find a post's audio.
  manifestPath: 'data/audio.json',
} as const
