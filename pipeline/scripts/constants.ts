export const NARRATION_CONFIG = {
  // Inserting speech habits into fixed text needs no reasoning; Haiku 5.5 does it for about 1/40 of Opus's price.
  model: 'claude-haiku-5-5',
  effort: 'low',
  maxTokens: 16000,
  concurrency: 8,
  maxRetries: 4,
  // Tries per paragraph when the script check rejects Claude's output, before the paragraph is read plain.
  attempts: 8,
  // Long paragraphs go to Haiku in sentence groups of about this many characters; one slip in a long request
  // otherwise threw away the whole paragraph.
  groupChars: 600,
  // Opus reads each Haiku script against its page and writes its own fix for every paragraph it flags. It runs
  // through `claude -p` on the Claude Code subscription, so `model` is a CLI model alias.
  review: { model: 'opus', effort: 'low', rulesPath: 'pipeline/narration-review.md' },
  // Sections where the narrator may react; the header is index 0 and always may. Context, numbers, failures and
  // the glossary describe problems or facts, where a reaction reads as approving of them.
  reactingSections: ['Architecture', 'Mechanisms', 'Design decisions', 'Lessons you can use', 'What they built'],
  ordinals: ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'],
  // Speech reorders small words ("It then forwards" becomes "And then it forwards"). Up to this many of these
  // words may go missing from a paragraph; every other page word must survive in order.
  looseWords: {
    max: 3,
    words: ['a', 'an', 'the', 'and', 'then', 'so', 'it', 'its', 'is', 'was', 'with', 'also', 'that', 'this', 'to', 'of', 'in', 'on', 'for', 'as', 'has', 'have', 'they', 'which', 'but'],
  },
  // Paragraphs are written one at a time, so the code hands each one a different reaction to keep them from repeating.
  reactions: [
    'I like that.',
    "That's smart.",
    'Which makes sense.',
    "That's, that's the right call.",
    'Pretty clever, you know?',
    "And that's the part I like.",
    "That's a good one.",
    'Which, you know, I respect.',
    "That's the way to do it.",
    'Smart, really smart.',
    "It's simple, and it works.",
    "That's, uh, that's nice.",
  ],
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
    // The file stays out of git, which the license asks for; download it again from that page into this path.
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
  dir: 'data/audio',
  // Maps each post id to its object key in the bucket, so the site can find a post's audio.
  manifestPath: 'data/audio.json',
} as const
