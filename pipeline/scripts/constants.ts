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
} as const

export const AUDIO_CONFIG = {
  bucket: 'anurags-read-audio',
  dir: 'data/audio',
  // Maps each post id to its object key in the bucket, so the site can find a post's audio.
  manifestPath: 'data/audio.json',
} as const
