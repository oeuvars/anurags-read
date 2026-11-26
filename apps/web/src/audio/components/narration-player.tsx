import { Show, createEffect, createSignal, createUniqueId, on, onCleanup, onMount } from 'solid-js'
import { Portal } from 'solid-js/web'
import { Button } from '../../components/ui/button'
import { Grid } from '../../components/ui/grid'
import { Slider, SliderFill, SliderLabel, SliderThumb, SliderTrack } from '../../components/ui/slider'
import { Stack } from '../../components/ui/stack'
import { Typography } from '../../components/ui/typography'
import { AUDIO_CONFIG, PLAYER_CONFIG } from '../constants'
import { formatClock, formatMinutes } from '../format'

/**
 * Listen, under an article's lead, and the drawer it opens. The drawer is a full-width band of paper on the bottom
 * edge over an overlay that frosts the page; its contents sit on the header's grid, cell for cell. The overlay, a drag
 * down or Escape closes the drawer and the narration keeps playing, so Listen shows its progress and opens it again.
 */
export const NarrationPlayer = (props: { audioKey: string; title: string; company: string }) => {
  const id = createUniqueId()
  const [open, setOpen] = createSignal(false)
  const [playing, setPlaying] = createSignal(false)
  const [time, setTime] = createSignal(0)
  const [duration, setDuration] = createSignal(Number.NaN)
  const [rate, setRate] = createSignal(1)
  const [drag, setDrag] = createSignal(0)
  // Listen has scrolled out of view, so the floating button stands in for it.
  const [away, setAway] = createSignal(false)
  let audio: HTMLAudioElement | undefined
  let trigger: HTMLButtonElement | undefined
  let toggle: HTMLButtonElement | undefined
  let sheet: HTMLDivElement | undefined
  let dragStart: { y: number; at: number } | undefined

  const started = () => playing() || time() > 0
  const floating = () => started() && away() && !open()
  // A failed load leaves the element paused, which the play and pause events already show.
  const play = () => audio?.play().catch(() => setPlaying(false))
  const seek = (seconds: number) => {
    if (!audio) return
    audio.currentTime = Math.min(Math.max(0, seconds), audio.duration || 0)
    setTime(audio.currentTime)
  }
  // timeupdate fires about four times a second; following frames keeps the seek line moving smoothly.
  const follow = () => {
    if (!audio || audio.paused) return
    setTime(audio.currentTime)
    requestAnimationFrame(follow)
  }

  const show = () => {
    setOpen(true)
    if (!started()) play()
    toggle?.focus({ preventScroll: true })
  }
  const hide = () => {
    setOpen(false)
    trigger?.focus({ preventScroll: true })
  }

  // While the drawer is open the page behind it is inert and does not scroll. Everything else in <body> is the page;
  // the drawer lives in its own portal there.
  const lockPage = (locked: boolean) => {
    document.documentElement.toggleAttribute('data-drawer', locked)
    Array.from(document.body.children)
      .filter((el) => !sheet || !el.contains(sheet))
      .forEach((el) => el.toggleAttribute('inert', locked))
  }
  createEffect(on(open, lockPage, { defer: true }))
  onCleanup(() => open() && lockPage(false))

  // The article goes back to the list on Escape. Listening in the capture phase on window runs first, so with the
  // drawer open the first Escape only closes it.
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !open()) return
    e.stopPropagation()
    hide()
  }

  // The narration reads out the breakdown on this page, which is its transcript, so the player drives an Audio object
  // rather than rendering an <audio> element. A detached Audio keeps playing, so it pauses when the article unmounts.
  onMount(() => {
    const media = new Audio(AUDIO_CONFIG.path + props.audioKey)
    media.preload = 'metadata'
    media.addEventListener('play', () => {
      setPlaying(true)
      requestAnimationFrame(follow)
    })
    media.addEventListener('pause', () => setPlaying(false))
    media.addEventListener('durationchange', () => setDuration(media.duration))
    media.addEventListener('timeupdate', () => setTime(media.currentTime))
    media.addEventListener('ended', () => seek(0))
    audio = media
    addEventListener('keydown', onKey, { capture: true })
    const watch = new IntersectionObserver(([entry]) => setAway(!entry?.isIntersecting))
    if (trigger) watch.observe(trigger)
    onCleanup(() => {
      media.pause()
      watch.disconnect()
      removeEventListener('keydown', onKey, { capture: true })
    })
  })

  // Dragging the sheet down past a share of its height, or flicking it, closes it; a shorter drag springs back. The
  // buttons and the seek slider keep their own pointer handling.
  const onPointerDown = (e: PointerEvent) => {
    if (!(e.target instanceof Element) || e.target.closest('button, [role="group"]')) return
    dragStart = { y: e.clientY, at: e.timeStamp }
    sheet?.setPointerCapture(e.pointerId)
  }
  const onPointerMove = (e: PointerEvent) => dragStart && setDrag(Math.max(0, e.clientY - dragStart.y))
  const onPointerEnd = (e: PointerEvent) => {
    if (!dragStart) return
    const distance = drag()
    const flick = distance / Math.max(1, e.timeStamp - dragStart.at) > PLAYER_CONFIG.flickPxPerMs
    dragStart = undefined
    setDrag(0)
    if (flick || distance > (sheet?.offsetHeight ?? 0) * PLAYER_CONFIG.dismissShare) hide()
  }

  const nextRate = () => {
    const { rates } = PLAYER_CONFIG
    const next = rates[(rates.indexOf(rate()) + 1) % rates.length] ?? 1
    if (audio) audio.playbackRate = next
    setRate(next)
  }

  return (
    <>
      <Button
        ref={trigger}
        variant="plain"
        aria-haspopup="dialog"
        aria-expanded={open()}
        aria-controls={id}
        class="group mt-5 w-fit items-center gap-3 font-medium"
        onClick={show}
      >
        <Stack
          as="span"
          align="center"
          justify="center"
          class="size-10 shrink-0 rounded-full bg-ink text-paper transition-colors group-hover:bg-ink/85"
        >
          <Show
            when={started()}
            fallback={
              <svg viewBox="0 0 10 10" aria-hidden="true" class="size-3 fill-current">
                <path d="M2.5 1l6.5 4-6.5 4z" />
              </svg>
            }
          >
            <Stack as="span" direction="row" align="end" aria-hidden="true" class="narration-bars h-3 gap-0.5" data-paused={!playing() || undefined}>
              <span />
              <span />
              <span />
            </Stack>
          </Show>
        </Stack>
        <span>{started() ? (playing() ? 'Listening' : 'Paused') : 'Listen'}</span>
        <Show when={Number.isFinite(duration())}>
          <Typography as="span" tone="muted" numeric>
            {started() ? `${formatClock(time())} / ${formatClock(duration())}` : formatMinutes(duration())}
          </Typography>
        </Show>
      </Button>

      <Portal>
        {/* Once Listen scrolls away, a round play and pause button rises into the bottom right corner, its ring the progress. */}
        <Button
          variant="plain"
          aria-label={playing() ? 'Pause narration' : 'Play narration'}
          inert={!floating() || undefined}
          data-shown={floating() || undefined}
          data-playing={playing() || undefined}
          class="narration-float items-center justify-center text-paper hover:text-paper"
          onClick={() => (playing() ? audio?.pause() : play())}
        >
          <svg viewBox="0 0 52 52" aria-hidden="true" class="absolute inset-0 size-full -rotate-90">
            <circle cx="26" cy="26" r="24" pathLength="1" class="narration-float-track" />
            <circle
              cx="26"
              cy="26"
              r="24"
              pathLength="1"
              class="narration-float-ring"
              style={{ 'stroke-dashoffset': 1 - (Number.isFinite(duration()) && duration() > 0 ? time() / duration() : 0) }}
            />
          </svg>
          <span aria-hidden="true" class="narration-morph">
            <i />
            <i />
          </span>
        </Button>
        <Stack aria-hidden="true" class="narration-overlay" data-open={open() || undefined} onClick={hide} />
        <Stack
          as="dialog"
          id={id}
          // Always open: the sheet hides by sliding away, which a closed dialog's display: none would cut short.
          ref={(el: HTMLDivElement) => {
            sheet = el
            el.setAttribute('open', '')
          }}
          aria-modal="true"
          aria-label="Narration"
          inert={!open() || undefined}
          data-open={open() || undefined}
          data-dragging={drag() > 0 || undefined}
          style={{ '--drag': `${drag()}px` }}
          class="narration-sheet"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
        >
          {/* The grab handle: a short 2px rule, the weight of the score meter. */}
          <span aria-hidden="true" class="mx-auto mt-2.5 block h-0.5 w-10 cursor-grab bg-ink/12" />
          {/* The header's grid: play where the brand is, the title over the seek rule in the lead's columns, time and controls in the facts column. */}
          <Grid colsLg={4} class="mx-auto w-full max-w-340 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-6 gap-y-3 px-4 pt-3.5 pb-5.5 sm:px-6">
            <Button
              ref={toggle}
              variant="plain"
              aria-label={playing() ? 'Pause' : 'Play'}
              data-playing={playing() || undefined}
              class="-mt-1 -ml-2 size-8 items-center justify-center"
              onClick={() => (playing() ? audio?.pause() : play())}
            >
              <span aria-hidden="true" class="narration-morph">
                <i />
                <i />
              </span>
            </Button>
            <Stack class="order-first col-span-full min-w-0 lg:order-none lg:col-span-2">
              <Typography variant="title" tone="muted" class="truncate">
                <span class="text-ink">{props.title}</span> {props.company}
              </Typography>
              <Slider
                minValue={0}
                maxValue={Number.isFinite(duration()) ? duration() : 0}
                step={1}
                value={[time()]}
                onChange={([seconds]) => seconds !== undefined && seek(seconds)}
                getValueLabel={({ values }) => `${formatClock(values[0] ?? 0)} of ${formatClock(duration())}`}
                class="mt-3"
              >
                <SliderLabel class="sr-only">Narration position</SliderLabel>
                <SliderTrack class="w-full">
                  <SliderFill />
                  <SliderThumb />
                </SliderTrack>
              </Slider>
            </Stack>
            <Stack align="end" gap="1.5" class="text-right text-sm lg:col-start-4">
              <Typography as="span" numeric>
                {formatClock(time())} <span class="text-muted">/ {formatClock(duration())}</span>
              </Typography>
              <Stack direction="row" gap="4">
                <Button class="tabular-nums" aria-label={`Back ${PLAYER_CONFIG.skipSeconds} seconds`} onClick={() => seek(time() - PLAYER_CONFIG.skipSeconds)}>
                  −{PLAYER_CONFIG.skipSeconds}
                </Button>
                <Button class="tabular-nums" aria-label={`Forward ${PLAYER_CONFIG.skipSeconds} seconds`} onClick={() => seek(time() + PLAYER_CONFIG.skipSeconds)}>
                  +{PLAYER_CONFIG.skipSeconds}
                </Button>
                <Button class="tabular-nums" aria-label="Playback speed" onClick={nextRate}>
                  {rate()}×
                </Button>
              </Stack>
            </Stack>
          </Grid>
        </Stack>
      </Portal>
    </>
  )
}
