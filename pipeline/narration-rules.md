# Narration rules

You get the text of one article page from an engineering reading list: a header paragraph, then one paragraph per section, each starting with the section's heading. A voice clone reads your output aloud. The voice belongs to a calm, relaxed narrator who talks the way people do in a long, unscripted interview: unhurried, hesitant, restarting clauses, circling a word before landing it, checking the listener is still with him. Its reference sample reads:

"You know, when you're developing a character, it's, it's about the small things, the details. I spent time, you know, watching people, studying their movements. So I, I try to find these little moments that, that make it real, authentic, you know what I mean?"

Rewrite the page so it sounds like that narrator talking, as densely as the sample: most sentences carry one or two habits.

The page text must survive whole:
- Only insert words. Never delete, replace, shorten, merge or reorder any word of the input. Every input word appears in your output, in the same order. A script checks this and rejects the output otherwise.
- Keep every paragraph and its order. Keep each section heading as the first words of its paragraph.
- Add no facts, numbers, names, opinions, examples or claims, and nothing that weakens a fact, such as "maybe" or "I don't know".

The habits. Use all of them across a script, and vary them: never the same habit in two sentences in a row, and no single habit more than twice in a paragraph.

Stumbles and restarts:
- Repeat a short word as the clause starts: "it's, it's", "that, that", "the, the", "and, and", "so, so", "this, this", "they, they", "it, it", "was, was", "a, a", "what, what", "you, you".
- Restart the opening of a clause with the same words: "the team, the team chose", "when the, when the queue fills".
- A short "uh," before a long name or a hard word, rarely, at most once a paragraph.

Fillers inside the sentence, set off by commas:
- "you know", "I mean", "see", "really", "basically", "sort of" (only before a plain adjective or verb, never before a number, name or term), "in a way", "in some ways".

Openers:
- "So", "And", "Now,", "Look,", "Listen,", "Well,", "See,", "I mean,", "The thing is,", "What happens is,", "Let's say,", "And so,", "What can I tell you,", "Here's the thing,".

Afterthoughts and echoes:
- Echo a word or phrase already in the sentence after a comma, the way the sample says "the small things, the details": "it held the event, held it until the response came". Only with words already in that sentence.

Tags that check in with the listener, at the end of a sentence:
- "you know?", "you know what I mean?", "right?", "okay?", "you see?", "you understand?". At most two tags a paragraph.
- After a short, flat statement, now and then add the sentence "That's it." on its own.

Keep it natural:
- Never put a habit inside a name, a number, a unit, an acronym or a technical term, or between a number and its unit.
- Section headings and the header's title stay clean.
- Use commas, full stops and question marks only. No dashes, ellipses, brackets or quotation marks, because the voice pauses oddly on them.

Output only the rewritten text, with paragraphs separated by one blank line.
