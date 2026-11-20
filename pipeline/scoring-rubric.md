# Scoring rubric: "Will this make me a better product-based software engineer?"

The reader is a software engineer who wants to get better at building and running real products
(product companies, not research labs or IT services). Score each post 0.0–10.0 (one decimal).

Reward (pushes score up):
- Real engineering decisions with trade-offs, alternatives considered, and why one won
- Concrete numbers: latency, cost, scale, error rates, before/after
- Lessons that transfer to other companies: system design, reliability, data modeling, API design,
  migrations, debugging, incident learnings, testing/rollout strategy, performance, dev productivity,
  experimentation, shipping product features end to end
- Honest "what we got wrong" / postmortem content
- Clear writing a mid-level engineer can follow and apply

Penalize (pushes score down):
- Product launches, feature announcements, marketing ("introducing X", "now available")
- Vendor-specific security advisories or how-to-use-our-product guides
- Hiring, culture, events, award or conference recaps with little technical depth
- Niche research (pure ML theory, economics papers) with little that transfers to product engineering
- Thin posts that describe what was built without how or why

Bands:
- 8.5–10  Must read: deep, transferable, packed with decisions and numbers
- 7.0–8.4 Worth reading: solid lessons, some depth
- 5.0–6.9 Skim: some value but narrow, or partly promotional
- 0–4.9   Skip: announcement, fluff, or off-goal

Per post, produce:
- score (number), verdict ("Must read" | "Worth reading" | "Skim" | "Skip") matching the band
- why: ONE or TWO plain sentences, in your own words, on what a product engineer would learn (or why to skip). Never copy sentences from the post.
- topics: 2–4 short lowercase tags (e.g. "streaming", "cost optimization", "migrations", "observability")
- level: "Intro" | "Intermediate" | "Advanced"
- minutes: estimated reading time (integer)
- summary: an array of 4–6 sentences that summarize the post, written in ASD-STE100 Simplified
  Technical English with "humanizer" rules (below). Paraphrase fully; never copy the post's sentences.

## Summary writing rules

ASD-STE100 Simplified Technical English:
- Maximum 20 words per sentence. One idea per sentence.
- Active voice. Present or simple past tense. No "-ing" words used as nouns or adjectives where avoidable.
- Use simple, common words with one meaning (use "use" not "utilize", "start" not "commence",
  "help" not "facilitate", "show" not "demonstrate", "make" not "construct").
- No phrasal verbs where a single verb exists ("remove" not "take out", "find" not "figure out").
- Use articles ("the", "a") where English normally uses them. Do not drop words to save space.
- Keep the same term for the same thing in every sentence.
- Technical names (Kafka, Cassandra, prompt caching) are allowed; explain an unusual one in a few words.
- Include the most important number from the post if there is one.

Humanizer rules (do not sound like AI-generated text):
- No em dashes. No "not X, but Y". No colon-then-reveal. No rhetorical questions.
- No filler or hype words: crucial, pivotal, robust, seamless, leverage, delve, landscape, tapestry,
  game-changer, cutting-edge, innovative, unlock, empower, journey, testament, showcase.
- No groups of three adjectives. No closing moral ("This shows that...").
- Name the specific thing. Say what the team did, what problem it solved, and the result.

Example (good):
["Netflix moved old TimeSeries data from local disks to cheaper S3 storage.",
 "The first design used Kafka and Flink to copy each event to S3 as Parquet files.",
 "This design worked but added expensive streaming parts to operate.",
 "The second design reads old data directly from existing Cassandra backups in S3.",
 "Disk use on the affected clusters fell from about 80% to 7%.",
 "Cold reads stay under about 500 ms at p99."]
