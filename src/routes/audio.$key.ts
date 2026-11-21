import { createFileRoute } from '@tanstack/solid-router'

// A narration mp3 from the R2 bucket, by its object key from data/audio.json.
export const Route = createFileRoute('/audio/$key')({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const { audioStore } = await import('../audio')
        return audioStore.respond({ key: params.key, request })
      },
    },
  },
})
