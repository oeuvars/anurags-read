import { createSignal, onCleanup, onMount } from 'solid-js'
import { Stack } from './ui/stack'

// Four stacked blur layers, each masked to a shorter band, so the blur deepens toward the edge (styles.css, .edge-fade).
const Layers = () => (
  <>
    <span />
    <span />
    <span />
    <span />
  </>
)

/** Blurred fades on the viewport's top and bottom edges, each shown only while content runs past that edge. */
export const EdgeFade = () => {
  const [above, setAbove] = createSignal(false)
  const [below, setBelow] = createSignal(false)

  onMount(() => {
    let frame = 0
    const measure = () => {
      frame = 0
      const root = document.documentElement
      setAbove(root.scrollTop > 0)
      // 1px of slack: fractional scroll positions never quite reach scrollHeight.
      setBelow(root.scrollTop + root.clientHeight < root.scrollHeight - 1)
    }
    const schedule = () => {
      frame ||= requestAnimationFrame(measure)
    }
    // The page grows on its own too (the list loads more rows), which moves the bottom without a scroll.
    const observer = new ResizeObserver(schedule)
    observer.observe(document.body)
    addEventListener('scroll', schedule, { passive: true })
    addEventListener('resize', schedule)
    measure()
    onCleanup(() => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      removeEventListener('scroll', schedule)
      removeEventListener('resize', schedule)
    })
  })

  return (
    <>
      <Stack aria-hidden="true" class="edge-fade top-0" data-on={above() || undefined}>
        <Layers />
      </Stack>
      <Stack aria-hidden="true" class="edge-fade bottom-0 -scale-y-100" data-on={below() || undefined}>
        <Layers />
      </Stack>
    </>
  )
}
