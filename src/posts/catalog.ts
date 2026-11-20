import raw from '../../data/posts.json?raw'
import type { Brief, Deep, Post, Verdict } from './types'

type Fields = Record<string, unknown>

const VERDICTS: ReadonlyArray<Verdict> = ['Must read', 'Worth reading', 'Skim', 'Skip']

const isFields = (x: unknown): x is Fields => typeof x === 'object' && x !== null && !Array.isArray(x)

const text = (x: unknown) => (typeof x === 'string' ? x : '')

// Older documents stored some sentence fields as one string, or `why` as an array.
const sentences = (x: unknown): string[] =>
  typeof x === 'string'
    ? x.split(/(?<=[.!?])\s+(?=[A-Z0-9])/).filter(Boolean)
    : Array.isArray(x)
      ? x.filter((s): s is string => typeof s === 'string' && s.length > 0)
      : []

const records = (x: unknown) => (Array.isArray(x) ? x.filter(isFields) : [])

const parseDeep = (x: unknown): Deep | null =>
  isFields(x)
    ? {
        context: sentences(x.context),
        architecture: sentences(x.architecture),
        mechanisms: records(x.mechanisms).map((m) => ({ name: text(m.name), detail: sentences(m.detail) })),
        decisions: records(x.decisions).map((d) => ({
          choice: text(d.choice),
          rejected: text(d.rejected),
          why: text(d.why),
        })),
        numbers: sentences(x.numbers),
        failures: sentences(x.failures),
        lessons: sentences(x.lessons),
        glossary: records(x.glossary).map((g) => ({ term: text(g.term), meaning: text(g.meaning) })),
      }
    : null

const parseBrief = (x: unknown): Brief | null =>
  isFields(x)
    ? {
        problem: sentences(x.problem),
        approach: sentences(x.approach),
        numbers: sentences(x.numbers),
        tradeoffs: sentences(x.tradeoffs),
        lessons: sentences(x.lessons),
      }
    : null

const parsePost = (x: Fields): Post => {
  const score = Number(x.score) || 0
  return {
    id: text(x.id),
    company: text(x.company),
    title: text(x.title),
    url: text(x.url),
    published: text(x.published),
    score,
    verdict: VERDICTS.find((v) => v === x.verdict) ?? 'Skip',
    why: sentences(x.why).join(' '),
    topics: sentences(x.topics),
    level: text(x.level),
    minutes: Number(x.minutes) || 0,
    summary: sentences(x.summary),
    deep: parseDeep(x.deep),
    brief: parseBrief(x.brief),
  }
}

const parsed: unknown = JSON.parse(raw)

export const posts = records(parsed).map(parsePost)
