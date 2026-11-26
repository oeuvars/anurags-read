export const EXPLAIN_CONFIG = {
  // A definition is an easy task, and Haiku keeps each lookup to a small fraction of a cent.
  model: 'claude-haiku-5-5',
  effort: 'low',
  maxTokens: 2048,
  /** Longest selection the menu offers to explain, and the server accepts. */
  maxChars: 400,
  /** Gap between the selection and the menu. */
  offsetPx: 8,
  /** A selection closer than this to the viewport top gets the menu below it, clear of the sticky index. */
  flipBelowPx: 160,
  /** The answer card's width, and the space it keeps from the viewport's sides. */
  cardWidthPx: 380,
  edgePx: 16,
  /** What the card says while Claude works, shuffled for each lookup; each line shows for verbMs. */
  verbs: ['Reading the passage', 'Looking it up', 'Weighing the context', 'Thinking it over', 'Finding an example', 'Putting it plainly'],
  verbMs: 1400,
  /** How long the popup's exit plays before it unmounts; matches .pop-in's exit in styles.css. */
  leaveMs: 160,
  /** After a tap inside the popup, how long a cleared selection is not taken as the reader closing it. */
  menuTapGraceMs: 700,
} as const

export const EXPLAIN_SYSTEM = `You explain a word or passage that a reader highlighted while reading a breakdown of an engineering blog post.
Write for an engineer who has not met the term before. No preamble, no restating the question, no markdown.
term: the highlighted word or phrase as a headword of at most four words, capitalised like the start of a sentence. For a highlighted sentence, name the idea it is about.
definition: its meaning in this context, in at most two short sentences and 35 words. Do not repeat the term.
example: one concrete sentence of at most 25 words that shows it in use.`
