/** Seconds as m:ss, the way a player shows elapsed and total time. Before the length is known, a dash. */
export const formatClock = (seconds: number) =>
  Number.isFinite(seconds) ? `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}` : '–:––'

/** Seconds as whole minutes, at least one, for the Listen button before playback starts. */
export const formatMinutes = (seconds: number) => `${Math.max(1, Math.round(seconds / 60))} min`
