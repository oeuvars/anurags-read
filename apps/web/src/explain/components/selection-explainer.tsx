import { Match, Show, Switch, createSignal, onCleanup, onMount } from 'solid-js'
import { Portal } from 'solid-js/web'
import { Button } from '../../components/ui/button'
import { Stack } from '../../components/ui/stack'
import { Typography } from '../../components/ui/typography'
import { EXPLAIN_CONFIG } from '../constants'
import { explainSelection } from '../server'
import type { Explanation } from '../types'

/** The highlighted text and where it sits, in document coordinates so the menu scrolls with it. */
interface Anchor {
  text: string
  x: number
  y: number
  below: boolean
  /** Touch screens: iOS and Android draw their own Copy / Look Up menu and handles around the selection, so the popup
   *  docks to the bottom edge instead of sitting next to the text. */
  docked: boolean
}

type Answer = { state: 'loading' } | { state: 'ready'; explanation: Explanation } | { state: 'failed' }

// Centred on the selection. The answer card is kept inside the viewport; the button is narrow enough to stay put.
const left = ({ x, card }: { x: number; card: boolean }) => {
  if (!card) return x
  const half = Math.min(EXPLAIN_CONFIG.cardWidthPx, innerWidth - 2 * EXPLAIN_CONFIG.edgePx) / 2
  return Math.min(Math.max(x, scrollX + EXPLAIN_CONFIG.edgePx + half), scrollX + innerWidth - EXPLAIN_CONFIG.edgePx - half)
}

/** The loading line: each verb flips in from below through a blur and leaves upward the same way. */
const Working = () => {
  // A fresh order for every lookup, so the card doesn't open on the same line each time.
  const verbs = EXPLAIN_CONFIG.verbs
    .map((text) => ({ text, rank: Math.random() }))
    .toSorted((x, y) => x.rank - y.rank)
    .map(({ text }) => text)
  const [step, setStep] = createSignal(0)
  const timer = setInterval(() => setStep((n) => n + 1), EXPLAIN_CONFIG.verbMs)
  onCleanup(() => clearInterval(timer))
  const verb = () => verbs[step() % verbs.length]
  return (
    <Typography variant="small" tone="muted" class="overflow-hidden" style={{ '--verb-ms': `${EXPLAIN_CONFIG.verbMs}ms` }}>
      {/* Keyed on the step, so each verb is a new element and its animation starts over. */}
      <Show when={verb()} keyed>
        {(text) => <span class="verb-flip">{text}…</span>}
      </Show>
    </Typography>
  )
}

/**
 * A small menu beside text highlighted inside `root`, whose one action asks Claude for a short definition and example.
 * Browsers don't let a page add items to their own Cut / Copy menu, so this floats next to it: above the selection with
 * a mouse. On touch screens it docks to the bottom edge, clear of the system menu and selection handles.
 */
export const SelectionExplainer = (props: { root: () => HTMLElement | undefined; postId: string }) => {
  const [anchor, setAnchor] = createSignal<Anchor>()
  // A plain signal, not createResource: reading a failed resource throws into the router's error boundary, which
  // re-mounts the page and drops the highlight.
  const [answer, setAnswer] = createSignal<Answer>()
  // Closing plays the popup's exit before it unmounts; a new selection in the meantime cancels it.
  const [leaving, setLeaving] = createSignal(false)
  let menu: HTMLDivElement | undefined
  let pressing = false
  // When the last press inside the popup began. On iOS a tap on the button clears the selection before the click.
  let menuPressAt = Number.NEGATIVE_INFINITY
  let leaveTimer: ReturnType<typeof setTimeout> | undefined

  const stay = () => {
    clearTimeout(leaveTimer)
    setLeaving(false)
  }
  const close = () => {
    if (!anchor() || leaving()) return
    setLeaving(true)
    leaveTimer = setTimeout(() => {
      setLeaving(false)
      setAnchor(undefined)
      setAnswer(undefined)
    }, EXPLAIN_CONFIG.leaveMs)
  }

  const ask = (text: string) => {
    const pending: Answer = { state: 'loading' }
    setAnswer(pending)
    // A reply that lands after the reader moved on to another selection is dropped.
    explainSelection({ data: { postId: props.postId, text } }).then(
      (explanation) => answer() === pending && setAnswer({ state: 'ready', explanation }),
      () => answer() === pending && setAnswer({ state: 'failed' }),
    )
  }

  const update = () => {
    const selection = getSelection()
    // Clicking or selecting inside the menu moves the selection there; that keeps the menu open.
    if (pressing || !selection || (selection.anchorNode && menu?.contains(selection.anchorNode))) return
    const text = selection.toString().trim()
    const range = selection.rangeCount ? selection.getRangeAt(0) : undefined
    if (!range || !text || text.length > EXPLAIN_CONFIG.maxChars || !props.root()?.contains(range.commonAncestorContainer)) {
      if (performance.now() - menuPressAt < EXPLAIN_CONFIG.menuTapGraceMs) return
      close()
      return
    }
    stay()
    if (text === anchor()?.text) return
    const rect = range.getBoundingClientRect()
    const docked = matchMedia('(pointer: coarse)').matches
    const below = !docked && rect.top < EXPLAIN_CONFIG.flipBelowPx
    setAnswer(undefined)
    setAnchor({
      text,
      x: rect.left + rect.width / 2 + scrollX,
      y: (below ? rect.bottom + EXPLAIN_CONFIG.offsetPx : rect.top - EXPLAIN_CONFIG.offsetPx) + scrollY,
      below,
      docked,
    })
  }

  // The selection settles on pointerup; updating mid-drag would chase the cursor.
  const onPointerDown = (e: PointerEvent) => {
    const inMenu = !!menu?.contains(e.target as Node)
    pressing = !inMenu
    if (inMenu) menuPressAt = e.timeStamp
  }
  const onPointerUp = () => {
    pressing = false
    update()
  }
  // Capture phase, so Escape closes the menu before the article's own Escape handler goes back to the list.
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !anchor()) return
    e.stopPropagation()
    getSelection()?.removeAllRanges()
    close()
  }

  onMount(() => {
    document.addEventListener('selectionchange', update)
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('pointerup', onPointerUp)
    document.addEventListener('pointercancel', onPointerUp)
    addEventListener('keydown', onKey, true)
    onCleanup(() => {
      document.removeEventListener('selectionchange', update)
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('pointerup', onPointerUp)
      document.removeEventListener('pointercancel', onPointerUp)
      removeEventListener('keydown', onKey, true)
      clearTimeout(leaveTimer)
    })
  })

  return (
    <Show when={anchor()} keyed>
      {(at) => (
        <Portal>
          <Stack
            ref={menu}
            align="center"
            class="z-30 -translate-x-1/2"
            classList={{ absolute: !at.docked, fixed: at.docked, '-translate-y-full': !at.below && !at.docked }}
            data-below={at.below || undefined}
            data-leaving={leaving() || undefined}
            style={{
              ...(at.docked
                ? { left: '50%', bottom: `calc(${EXPLAIN_CONFIG.edgePx}px + env(safe-area-inset-bottom))` }
                : { left: `${left({ x: at.x, card: !!answer() })}px`, top: `${at.y}px` }),
              width: answer() ? `min(${EXPLAIN_CONFIG.cardWidthPx}px, calc(100vw - ${2 * EXPLAIN_CONFIG.edgePx}px))` : undefined,
            }}
          >
            <Show
              when={answer()}
              fallback={
                <Button
                  variant="plain"
                  class="pop-in bg-ink px-3 py-1.5 text-sm font-semibold text-paper shadow-[0_8px_24px_-10px_rgb(0_0_0/0.5)] hover:text-paper"
                  // Keeps the highlight: a mousedown on a button would otherwise clear the selection.
                  onMouseDown={(e: MouseEvent) => e.preventDefault()}
                  onClick={() => ask(at.text)}
                >
                  Ask Claude
                </Button>
              }
            >
              {/* The ruled note: square paper under a 2px ink rule, the answer set in the header's two tones. */}
              <Stack
                aria-live="polite"
                class="pop-in w-full border-t-2 border-ink bg-paper px-[18px] pt-3.5 pb-4 text-left shadow-[0_0_0_1px_var(--color-line),0_24px_48px_-12px_rgb(0_0_0/0.45)]"
              >
                <Switch>
                  <Match when={answer()?.state === 'failed'}>
                    {/* The server's message names SDK and auth internals, so the reader gets one plain line. */}
                    <Typography variant="small" tone="muted">
                      Claude could not explain that.
                    </Typography>
                  </Match>
                  <Match when={((a) => a?.state === 'ready' && a.explanation)(answer())}>
                    {(explanation) => (
                      <>
                        <Typography variant="title" tone="muted" class="answer-in leading-[1.22]">
                          <span class="text-ink">
                            {explanation().term}
                            {/[.?!]$/.test(explanation().term) ? '' : '.'}
                          </span>{' '}
                          {explanation().definition}
                        </Typography>
                        <Typography variant="small" tone="muted" class="answer-in mt-3 border-t border-line pt-2.5 leading-normal [animation-delay:70ms]">
                          {explanation().example}
                        </Typography>
                      </>
                    )}
                  </Match>
                  <Match when={answer()?.state === 'loading'}>
                    <Working />
                  </Match>
                </Switch>
              </Stack>
            </Show>
          </Stack>
        </Portal>
      )}
    </Show>
  )
}
