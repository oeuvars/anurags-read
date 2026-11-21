import { env } from 'cloudflare:workers'
import { AUDIO_CONFIG } from './constants'

/**
 * Narration audio in the R2 bucket. Server only: it reads the Worker's AUDIO binding, so the audio route imports it
 * lazily and the browser bundle never includes it.
 */
export class AudioStore {
  /**
   * The object at `key` as an HTTP response. A Range header gets a 206 with just those bytes, which browsers need to
   * seek and Safari needs to play at all.
   */
  async respond({ key, request }: { key: string; request: Request }): Promise<Response> {
    const object = await env.AUDIO.get(key, { range: request.headers })
    if (!object) return new Response(null, { status: 404 })

    const headers = new Headers({ 'accept-ranges': 'bytes', 'cache-control': AUDIO_CONFIG.cacheControl, etag: object.httpEtag })
    object.writeHttpMetadata(headers)
    const { range, size } = object
    if (!request.headers.has('range') || !range) {
      headers.set('content-length', String(size))
      return new Response(object.body, { headers })
    }

    // R2 reports the range as an offset and length, or as a suffix (the last n bytes).
    const start = range.suffix === undefined ? (range.offset ?? 0) : size - range.suffix
    const length = range.suffix ?? range.length ?? size - start
    headers.set('content-range', `bytes ${start}-${start + length - 1}/${size}`)
    headers.set('content-length', String(length))
    return new Response(object.body, { status: 206, headers })
  }
}

export const audioStore = new AudioStore()
