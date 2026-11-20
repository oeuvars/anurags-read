import { For } from 'solid-js'
import { SOURCES, VERDICT_BANDS } from '../posts/constants'

export default function SiteFooter() {
  return (
    <footer>
      <section>
        <h2>Sources</h2>
        <ul>
          <For each={SOURCES}>
            {(source) => (
              <li>
                <a href={source.url} target="_blank" rel="noopener">
                  {source.company}
                </a>
              </li>
            )}
          </For>
        </ul>
      </section>
      <section>
        <h2>How posts are scored</h2>
        <dl>
          <For each={VERDICT_BANDS}>
            {(band) => (
              <>
                <dt>{band.range}</dt>
                <dd>{band.verdict}</dd>
              </>
            )}
          </For>
        </dl>
      </section>
    </footer>
  )
}
