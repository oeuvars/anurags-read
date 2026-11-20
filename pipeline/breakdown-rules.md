# Deep technical breakdown rules ("deep")

You write a deep technical breakdown of one engineering blog post for a software engineer who wants to
understand exactly how the system works. Read the WHOLE post first: WebFetch the article URL with a prompt
that asks for an exhaustive, section-by-section technical account: every component and its role, data
flow and request path, data structures, algorithms, protocols, configuration values, code-level
techniques (described, not copied), every number, every alternative considered and why it lost, every
failure, incident or limitation. If the page is long, fetch it more than once with prompts that focus on
different parts. Never write from the title or a snippet.

Output for each post, a JSON object:
{"id": "<doc id given to you>",
 "deep": {
   "context":      [3-5 sentences: the product situation, the scale, the constraints, and why the old way failed],
   "architecture": [4-8 sentences: the overall design. Name each component and say how requests or data
                    move between them, in order],
   "mechanisms":   [3-6 objects {"name": "<short name of one technique or component>",
                    "detail": [3-7 sentences that explain how it works inside: inputs, outputs, data
                    structures, algorithms, ordering, failure handling, configuration]}],
   "decisions":    [2-5 objects {"choice": "<what they chose>", "rejected": "<the alternative, or \"\" if the
                    post names none>", "why": "<1-2 sentences on the reason>"}],
   "numbers":      [3-10 short facts with the concrete figures (scale, latency, cost, error rates, before
                    and after). Use fewer only if the post has fewer],
   "failures":     [2-6 sentences: what went wrong, edge cases, risks they accepted, limits that remain],
   "lessons":      [3-5 sentences: practical lessons another product engineer can apply],
   "glossary":     [2-6 objects {"term": "...", "meaning": "<one plain sentence>"} for terms a mid-level
                    engineer may not know]
 }}

Depth and length: be specific and technical. Prefer exact names and values from the post (component
names, settings, sizes, protocols) over general statements. Target about 650-1000 words in total for a
long post (3,000+ words), proportionally less for shorter posts. HARD LIMIT: never more than about one
quarter (25%) of the original post's length. If the post is short, keep the breakdown short.

Do NOT mirror the post: do not follow its section order or headings, do not reproduce its code, config
files, tables, diagrams or lists, and never copy its sentences or distinctive phrases. Everything is your
own paraphrase in the structure above. Short technical names (Kafka, ROCS, KeyedCoProcessFunction,
TOAST) are fine.

Write every sentence in ASD-STE100 Simplified Technical English:
- Maximum 20 words per sentence (25 allowed for a description that cannot be split). One idea per sentence.
- Active voice. Present or simple past tense.
- Simple common words with one meaning: "use" not "utilize", "help" not "facilitate", "show" not
  "demonstrate", "start" not "commence", "make" not "construct".
- No phrasal verbs where one verb exists ("remove" not "take out", "find" not "figure out").
- Keep articles ("the", "a"). Keep the same term for the same thing in all sentences.

Humanizer rules: no em dashes; no "not X, but Y"; no colon-then-reveal; no rhetorical questions; no hype or
filler words (crucial, pivotal, robust, seamless, leverage, delve, landscape, tapestry, game-changer,
cutting-edge, innovative, unlock, empower, journey, testament, showcase); no groups of three adjectives;
no closing moral. Name the specific thing, say what the team did, why, and the result.

Before you finish, check with Python for every post: the JSON loads; no sentence over 25 words; no em
dash; total word count of "deep"; and that it is at most about 25% of your estimate of the original's
word count. Fix anything that fails.
