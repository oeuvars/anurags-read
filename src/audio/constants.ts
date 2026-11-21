export const AUDIO_CONFIG = {
  /** Path the audio route serves a narration's object key under. */
  path: '/audio/',
  /** Object keys carry a hash of the script and speech settings, so a key's bytes never change. */
  cacheControl: 'public, max-age=31536000, immutable',
}

export const PLAYER_CONFIG = {
  /** Speeds the speed button steps through, in order. */
  rates: [1, 1.25, 1.5, 2],
  skipSeconds: 15,
  /** A drag down past this share of the drawer's height closes it. */
  dismissShare: 1 / 3,
  /** A drag down faster than this, in px per ms, closes it however short. */
  flickPxPerMs: 0.5,
}
