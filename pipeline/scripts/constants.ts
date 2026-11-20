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

export const SPEECH_CONFIG = {
  // Jim, a Cockney voice from the ElevenLabs Voice Library. Library voices need a paid plan over the API.
  voiceId: 'sQGQZsvZ9uPuxtTy1uNh',
  modelId: 'eleven_v4',
  outputFormat: 'mp3_44100_64',
  // Free allows 2 concurrent requests; paid plans allow 3 or more.
  concurrency: 2,
  outDir: 'data/audio',
} as const
