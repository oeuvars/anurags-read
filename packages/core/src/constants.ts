export const VERDICT_BANDS = [
  { verdict: 'Must read', range: '8.5 to 10' },
  { verdict: 'Worth reading', range: '7.0 to 8.4' },
  { verdict: 'Skim', range: '5.0 to 6.9' },
  { verdict: 'Skip', range: '0 to 4.9' },
] as const

/** Every verdict, best first. */
export const VERDICTS = VERDICT_BANDS.map((band) => band.verdict)
