export const SPEECH_CONFIG = {
  endpoint: 'https://api.fish.audio/v1/tts',
  postsPath: 'data/posts.json',
  // Without post ids, posts scoring at least this get audio: Skim, Worth reading and Must read.
  minScore: 5,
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
    // Fish joins its chunks with stretches of pure digital silence that sound like the audio cut out.
    // Spans at least this quiet and this long are removed, leaving the natural pause around them.
    seam: { noiseDb: -90, minSeconds: 0.1 },
  },
} as const

export const AUDIO_CONFIG = {
  bucket: 'anurags-read-audio',
  dir: 'data/audio',
  // Maps each post id to its object key in the bucket, so the site can find a post's audio.
  manifestPath: 'data/audio.json',
} as const
