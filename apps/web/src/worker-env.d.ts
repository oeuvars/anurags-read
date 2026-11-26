// The part of the Workers runtime the server code uses. The full runtime types that cf generates into .cloudflare/types
// clash with the DOM lib the app compiles against, so they stay out of tsconfig and this declares only what is used.
declare module 'cloudflare:workers' {
  interface R2ObjectBody {
    body: ReadableStream
    size: number
    /** The bytes served, when the request asked for a range. R2 leaves the parts the range didn't use undefined. */
    range?: { offset?: number; length?: number; suffix?: number }
    httpEtag: string
    writeHttpMetadata(headers: Headers): void
  }

  export const env: {
    AUDIO: { get(key: string, options: { range: Headers }): Promise<R2ObjectBody | null> }
    /** A Worker secret; local dev reads it from apps/web/.dev.vars. */
    ANTHROPIC_API_KEY: string
    /** Ask Claude's per-IP limiter, configured in cloudflare.config.ts. */
    EXPLAIN_LIMIT: { limit(options: { key: string }): Promise<{ success: boolean }> }
  }
}
