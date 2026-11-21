export const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Scrolls an element to the top of the viewport, smoothly unless the reader asked for reduced motion. */
export const scrollToStart = (element: Element | null | undefined) =>
  element?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })

/** Scrolls a sideways strip just enough to show one of its items, or not at all when it is already in view. */
export const revealInRow = ({ row, item }: { row: HTMLElement; item: HTMLElement }) => {
  const start = item.offsetLeft - row.offsetLeft
  const end = start + item.offsetWidth
  if (start >= row.scrollLeft && end <= row.scrollLeft + row.clientWidth) return
  row.scrollTo({
    left: start < row.scrollLeft ? start : end - row.clientWidth,
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
  })
}
