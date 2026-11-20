import { READER_CONFIG, USER_MOVE_EVENTS } from '../constants'
import type { ReadingPositions } from '../positions'
import type { ArticleSessionOptions } from '../types'

/**
 * One visit to an article: tracks the heading in view, saves where the reader is, and on open scrolls back to where
 * they stopped last time. `start` attaches the listeners, `close` removes them.
 */
export class ArticleSession {
  readonly #options: ArticleSessionOptions
  readonly #positions: ReadingPositions
  #saveTimer: ReturnType<typeof setTimeout> | undefined
  #markTimer: ReturnType<typeof setTimeout> | undefined
  #spyFrame = 0
  #userMoved = false

  constructor({ positions, ...options }: ArticleSessionOptions & { positions: ReadingPositions }) {
    this.#options = options
    this.#positions = positions
  }

  start() {
    addEventListener('scroll', this.#onScroll, { passive: true })
    addEventListener('resize', this.#onScroll)
    addEventListener('pagehide', this.#save)
    document.addEventListener('visibilitychange', this.#onHide)
    for (const type of USER_MOVE_EVENTS) addEventListener(type, this.#onUserMove, { passive: true })
    this.#resume()
    this.#spy()
  }

  close() {
    clearTimeout(this.#saveTimer)
    clearTimeout(this.#markTimer)
    cancelAnimationFrame(this.#spyFrame)
    removeEventListener('scroll', this.#onScroll)
    removeEventListener('resize', this.#onScroll)
    removeEventListener('pagehide', this.#save)
    document.removeEventListener('visibilitychange', this.#onHide)
    for (const type of USER_MOVE_EVENTS) removeEventListener(type, this.#onUserMove)
  }

  // Resume where the reader left off. The router resets scroll after render and late fonts shift layout, so the
  // jump repeats until the reader scrolls on their own.
  #resume() {
    const { id, blocks, readingLine } = this.#options
    const saved = this.#positions.load(id)
    const all = blocks()
    const target = saved?.block ? all[Math.min(saved.block, all.length - 1)] : undefined
    if (!target) return
    const jump = () => {
      if (this.#userMoved) return
      const top = target.getBoundingClientRect().top + window.scrollY - readingLine() - READER_CONFIG.resumeGapPx
      window.scrollTo(0, Math.max(0, top))
    }
    requestAnimationFrame(() => requestAnimationFrame(jump))
    document.fonts.ready.then(jump)
    target.dataset.resume = ''
    this.#markTimer = setTimeout(() => delete target.dataset.resume, READER_CONFIG.resumeMarkMs)
  }

  #save = () => {
    const { id, blocks, readingLine } = this.#options
    const line = readingLine() + READER_CONFIG.readingLineSlackPx
    const block = Math.max(0, blocks().findIndex((b) => b.getBoundingClientRect().bottom > line))
    this.#positions.save({ id, position: { block, t: Date.now() } })
  }

  #spy = () => {
    this.#spyFrame = 0
    const ids = this.#options.headingIds()
    const atBottom =
      window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - READER_CONFIG.bottomSlackPx
    const passed = ids.filter(
      (id) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= READER_CONFIG.spyLinePx,
    )
    this.#options.onActive(atBottom ? ids.at(-1) : (passed.at(-1) ?? ids[0]))
  }

  #onScroll = () => {
    if (!this.#spyFrame) this.#spyFrame = requestAnimationFrame(this.#spy)
    clearTimeout(this.#saveTimer)
    this.#saveTimer = setTimeout(this.#save, READER_CONFIG.savePositionDebounceMs)
  }

  #onHide = () => document.visibilityState === 'hidden' && this.#save()

  #onUserMove = () => {
    this.#userMoved = true
  }
}
