import { For } from 'solid-js'
import { SOURCES, VERDICT_BANDS } from '../posts/constants'

export default function SiteFooter() {
  return (
    <footer class="mt-[70px] grid grid-cols-1 gap-x-6 gap-y-8 border-t border-line pt-3.5 pb-10 text-[13px] md:grid-cols-2 lg:grid-cols-4">
      <section class="lg:col-span-2">
        <h2 class="pb-2 text-muted">Sources</h2>
        <ul class="columns-2 gap-6 sm:columns-3">
          <For each={SOURCES}>
            {(source) => (
              <li class="break-inside-avoid py-0.5">
                <a href={source.url} target="_blank" rel="noopener" class="hover:text-signal">
                  {source.company}
                </a>
              </li>
            )}
          </For>
        </ul>
      </section>
      <section class="lg:col-span-2">
        <h2 class="pb-2 text-muted">How posts are scored</h2>
        <dl class="grid grid-cols-[auto_1fr] gap-x-6">
          <For each={VERDICT_BANDS}>
            {(band) => (
              <>
                <dt class="border-t border-line py-1 text-muted">{band.range}</dt>
                <dd class="border-t border-line py-1" classList={{ 'text-signal': band.verdict === 'Must read' }}>
                  {band.verdict}
                </dd>
              </>
            )}
          </For>
        </dl>
      </section>
    </footer>
  )
}
