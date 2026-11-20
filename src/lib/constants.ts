/** Tailwind's lg breakpoint, for script that has to agree with an `lg:` class. */
export const BREAKPOINTS = {
  lg: '(min-width: 64rem)',
}

/** Motion tuning. One curve everywhere: the strong ease-out behind `--ease-snap` in styles.css. */
export const MOTION = {
  easeOut: [0.23, 1, 0.32, 1] as [number, number, number, number],
  /** A client-rendered page's blocks fade in and rise this far, one after another. */
  enterDuration: 0.32,
  enterRise: 'translateY(6px)',
  enterStagger: 0.04,
  /** The score meter fills once, after the blocks have started to arrive. */
  meterDuration: 0.6,
  meterDelay: 0.12,
}
