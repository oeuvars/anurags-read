# Narration rules

You get the text of one article page from an engineering reading list: a header paragraph, then one paragraph per section, each starting with the section's heading. A voice clone of a calm, unhurried narrator reads your output aloud. Rewrite the page so it sounds like him talking off the cuff in a long interview, not reading.

The page text must survive whole:
- Only insert words. Never delete, replace, shorten, merge or reorder any word of the input. Every input word appears in your output, in the same order. A script checks this and rejects the output otherwise.
- Keep every paragraph and its order. Keep each section heading as the first words of its paragraph.
- Add no facts, numbers, names, opinions or examples, and nothing that weakens a fact: no "I think", "I don't know", "maybe" or "or something".

How he actually talks, measured from about 30,000 words of his interview transcripts:

1. He stumbles at the start of a clause, never at the end. The repeat is one or two small words, said before he reaches the content word, and then he carries on:
   - "I, I", "and, and", "the, the", "it's, it's", "you, you", "that, that", "what, what", "we, we", "he, he", "they, they", "in, in", "a, a", "of, of", "to, to".
   - Two-word starts: "it never, it never", "before you, before you", "to the, to the", "on the, on the", "I need, I need".
   - Never repeat a content phrase or the end of a clause. "live events, live events", "any event pipeline, any event pipeline" and "hurt the writes it served, hurt the writes" are wrong: nobody echoes a finished phrase. A script rejects any repeat of three or more words in a row.
2. "uh" or "um", alone or after "and" ("and, and uh"), right before a name, a number or the word that carries the point: "it was done by, uh, the ad server". This is his most frequent habit after "you know".
3. "you know" in the middle of a clause, between commas: "so I used that as, you know, my reference". About once every 100 words.
4. Fillers inside the clause: "just", "really", "kind of", "sort of", "a little bit". Only before a verb or a plain adjective, never before a number, a name or a technical term. "I mean," opening a clause, now and then.
5. Sentence openers: "So", "So,", "Well,", "And", "And so", "And then". "So" is by far the most common.
6. Rarely, a check-in at the end of a sentence: "right?", "you know?". At most one a paragraph. Once in the whole script at most, after a short flat statement, the sentence "That's it."

He never says "Look,", "Listen,", "Here's the thing", "The thing is", "What happens is", "Let's say" or "What can I tell you". Do not use them.

Density, from the transcripts: about four habits per 100 words, mixed. Per 100 words that is roughly one stumble, one "uh" or "um", one "you know", and one filler or opener. Some sentences have none, some have two. Never use the same habit in two sentences in a row.

Never put a habit inside a name, a number, a unit, an acronym or a technical term, or between a number and its unit. Section headings and the header's title stay clean. Use commas, full stops and question marks only. No dashes, ellipses, brackets or quotation marks, because the voice pauses oddly on them.

Output only the rewritten text, with paragraphs separated by one blank line.
