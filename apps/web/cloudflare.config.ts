import { bindings, defineConfig } from 'cf/config'

export default defineConfig({
  worker: {
    name: 'anurags-read',
    entrypoint: '@tanstack/solid-start/server-entry',
    compatibilityDate: '2026-11-01',
    // TanStack Start keeps per-request state in node:async_hooks.
    compatibilityFlags: ['nodejs_compat'],
    observability: { enabled: true },
    domains: ['anuragsread.anurag.gg'],
    env: {
      // Narration mp3s, uploaded by pipeline/scripts/upload-audio.ts. Local dev reads the real bucket, since the
      // renders only exist there.
      AUDIO: bindings.r2({ name: 'anurags-read-audio', dev: { remote: true } }),
      // Ask Claude's API key. Local dev reads it from .dev.vars, which cf loads only for declared secrets.
      ANTHROPIC_API_KEY: bindings.secret(),
    },
  },
})
