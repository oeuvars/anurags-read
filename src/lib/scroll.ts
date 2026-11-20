/** Scrolls an element to the top of the viewport, smoothly unless the reader asked for reduced motion. */
export const scrollToStart = (element: Element | null | undefined) =>
  element?.scrollIntoView({
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    block: 'start',
  })
