import { VERDICTS } from '../constants'
import type { Brief, Deep, Post } from '../types'

type Fields = Record<string, unknown>

/** Turns stored post documents into typed posts, tolerating the shapes older documents used. */
export class PostParser {
  /** `audio` is data/audio.json: each post id mapped to its narration's object key. */
  parseAll({ raw, audio }: { raw: unknown; audio: unknown }): Post[] {
    const keys = this.#isFields(audio) ? audio : {}
    return this.#records(raw).map((fields) => this.#post({ x: fields, keys }))
  }

  #post({ x, keys }: { x: Fields; keys: Fields }): Post {
    return {
      id: this.#text(x.id),
      company: this.#text(x.company),
      title: this.#text(x.title),
      url: this.#text(x.url),
      published: this.#text(x.published),
      score: Number(x.score) || 0,
      verdict: VERDICTS.find((v) => v === x.verdict) ?? 'Skip',
      why: this.#sentences(x.why).join(' '),
      topics: this.#sentences(x.topics),
      level: this.#text(x.level),
      minutes: Number(x.minutes) || 0,
      summary: this.#sentences(x.summary),
      deep: this.#deep(x.deep),
      brief: this.#brief(x.brief),
      audio: this.#text(keys[this.#text(x.id)]) || null,
    }
  }

  #deep(x: unknown): Deep | null {
    if (!this.#isFields(x)) return null
    return {
      context: this.#sentences(x.context),
      architecture: this.#sentences(x.architecture),
      mechanisms: this.#records(x.mechanisms).map((m) => ({ name: this.#text(m.name), detail: this.#sentences(m.detail) })),
      decisions: this.#records(x.decisions).map((d) => ({
        choice: this.#text(d.choice),
        rejected: this.#text(d.rejected),
        why: this.#text(d.why),
      })),
      numbers: this.#sentences(x.numbers),
      failures: this.#sentences(x.failures),
      lessons: this.#sentences(x.lessons),
      glossary: this.#records(x.glossary).map((g) => ({ term: this.#text(g.term), meaning: this.#text(g.meaning) })),
    }
  }

  #brief(x: unknown): Brief | null {
    if (!this.#isFields(x)) return null
    return {
      problem: this.#sentences(x.problem),
      approach: this.#sentences(x.approach),
      numbers: this.#sentences(x.numbers),
      tradeoffs: this.#sentences(x.tradeoffs),
      lessons: this.#sentences(x.lessons),
    }
  }

  #isFields(x: unknown): x is Fields {
    return typeof x === 'object' && x !== null && !Array.isArray(x)
  }

  #records(x: unknown): Fields[] {
    return Array.isArray(x) ? x.filter((item) => this.#isFields(item)) : []
  }

  #text(x: unknown) {
    return typeof x === 'string' ? x : ''
  }

  // Older documents stored some sentence fields as one string, or `why` as an array.
  #sentences(x: unknown): string[] {
    if (typeof x === 'string') return x.split(/(?<=[.!?])\s+(?=[A-Z0-9])/).filter(Boolean)
    return Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string' && s.length > 0) : []
  }
}
