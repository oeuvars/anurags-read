import { Link, createFileRoute, useCanGoBack, useNavigate, useRouter } from '@tanstack/solid-router'
import { For, Show, createEffect, createMemo, createSignal, on, onCleanup } from 'solid-js'
import type { JSX } from 'solid-js'
import SiteFooter from '../components/SiteFooter'
import { READER_CONFIG } from '../posts/constants'
import { formatDate, formatScore } from '../posts/format'
import { getPost } from '../posts/server'
import type { Post } from '../posts/types'
import { loadPosition, savePosition } from '../reader/storage'

export const Route = createFileRoute('/posts/$postId')({
  loader: ({ params }) => getPost({ data: params.postId }),
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData ? `${loaderData.title} | Anurag's Read` : "Anurag's Read" }],
  }),
  notFoundComponent: () => (
    <main>
      <h1>Post not found</h1>
      <Link to="/">Reading list</Link>
    </main>
  ),
  component: Article,
})

interface Heading {
  id: string
  title: string
}

interface ArticleSection extends Heading {
  subs: Heading[]
  body: () => JSX.Element
}

// Readable blocks carry `data-block`; a saved reading position is an index into them.
const BLOCK = { 'data-block': '' }

const Prose = (props: { sentences: string[]; per?: number }) => {
  const per = () => props.per ?? 3
  const paragraphs = () =>
    Array.from({ length: Math.ceil(props.sentences.length / per()) }, (_, i) =>
      props.sentences.slice(i * per(), (i + 1) * per()).join(' '),
    )
  return <For each={paragraphs()}>{(paragraph) => <p {...BLOCK}>{paragraph}</p>}</For>
}

const Marks = (props: { items: string[] }) => (
  <ul>
    <For each={props.items}>{(item) => <li {...BLOCK}>{item}</li>}</For>
  </ul>
)

const sectionsFor = (post: Post): ArticleSection[] => {
  const { deep, brief } = post
  const section = (id: string, title: string, show: number, body: () => JSX.Element, subs: Heading[] = []) =>
    show ? [{ id, title, subs, body }] : []

  if (deep?.architecture.length) {
    const mechanisms = deep.mechanisms.map((m, i) => ({ ...m, id: `s-mech-${i}`, title: m.name }))
    return [
      ...section('s-context', 'Context', deep.context.length, () => <Prose sentences={deep.context} />),
      ...section('s-arch', 'Architecture', 1, () => <Prose sentences={deep.architecture} />),
      ...section(
        's-mech',
        'How it works',
        mechanisms.length,
        () => (
          <For each={mechanisms}>
            {(m, i) => (
              <article id={m.id}>
                <h3 {...BLOCK}>
                  {String(i() + 1).padStart(2, '0')} {m.name}
                </h3>
                <Prose sentences={m.detail} per={4} />
              </article>
            )}
          </For>
        ),
        mechanisms,
      ),
      ...section('s-dec', 'Design decisions', deep.decisions.length, () => (
        <For each={deep.decisions}>
          {(d) => (
            <dl {...BLOCK}>
              <dt>Chose</dt>
              <dd>{d.choice}</dd>
              <Show when={d.rejected}>
                <dt>Instead of</dt>
                <dd>{d.rejected}</dd>
              </Show>
              <Show when={d.why}>
                <dt>Why</dt>
                <dd>{d.why}</dd>
              </Show>
            </dl>
          )}
        </For>
      )),
      ...section('s-num', 'Key numbers', deep.numbers.length, () => <Marks items={deep.numbers} />),
      ...section('s-fail', 'Failures and limits', deep.failures.length, () => <Marks items={deep.failures} />),
      ...section('s-les', 'Lessons you can use', deep.lessons.length, () => <Marks items={deep.lessons} />),
      ...section('s-glo', 'Glossary', deep.glossary.length, () => (
        <dl>
          <For each={deep.glossary}>
            {(g) => (
              <>
                <dt {...BLOCK}>{g.term}</dt>
                <dd {...BLOCK}>{g.meaning}</dd>
              </>
            )}
          </For>
        </dl>
      )),
    ]
  }

  if (brief?.approach.length) {
    return [
      ...section('s-context', 'The problem', brief.problem.length, () => <Prose sentences={brief.problem} />),
      ...section('s-arch', 'What they built', 1, () => <Prose sentences={brief.approach} />),
      ...section('s-num', 'Key numbers', brief.numbers.length, () => <Marks items={brief.numbers} />),
      ...section('s-fail', 'Trade-offs and failures', brief.tradeoffs.length, () => <Marks items={brief.tradeoffs} />),
      ...section('s-les', 'Lessons you can use', brief.lessons.length, () => <Marks items={brief.lessons} />),
    ]
  }

  return section('s-sum', 'Summary', post.summary.length, () => <Marks items={post.summary} />)
}

function Article() {
  const post = Route.useLoaderData()
  const router = useRouter()
  const navigate = useNavigate()
  const canGoBack = useCanGoBack()
  const [active, setActive] = createSignal<string>()
  let body: HTMLDivElement | undefined
  let topBar: HTMLElement | undefined

  const sections = createMemo(() => sectionsFor(post()))
  const headings = createMemo(() => sections().flatMap((s) => [s, ...s.subs]))
  const hasBreakdown = () => !!post().deep?.architecture.length || !!post().brief?.approach.length

  // Going back keeps the list's filters and scroll position; a direct visit has no list to return to.
  const goBack = () => (canGoBack() ? router.history.back() : navigate({ to: '/' }))

  const blocks = () => Array.from(body?.querySelectorAll<HTMLElement>('[data-block]') ?? [])
  const readingLine = () => Math.max(0, topBar?.getBoundingClientRect().bottom ?? 0)

  const jumpTo = (id: string) =>
    document.getElementById(id)?.scrollIntoView({
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      block: 'start',
    })

  createEffect(
    on(
      () => post().id,
      (id) => {
        let saveTimer: ReturnType<typeof setTimeout> | undefined
        let spyFrame = 0
        let userMoved = false

        const save = () => {
          const line = readingLine() + 8
          savePosition(id, { block: Math.max(0, blocks().findIndex((b) => b.getBoundingClientRect().bottom > line)), t: Date.now() })
        }

        const spy = () => {
          spyFrame = 0
          const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4
          const passed = headings().filter(
            (h) => (document.getElementById(h.id)?.getBoundingClientRect().top ?? Infinity) <= READER_CONFIG.spyLinePx,
          )
          setActive(atBottom ? headings().at(-1)?.id : (passed.at(-1)?.id ?? headings()[0]?.id))
        }

        const onScroll = () => {
          if (!spyFrame) spyFrame = requestAnimationFrame(spy)
          clearTimeout(saveTimer)
          saveTimer = setTimeout(save, READER_CONFIG.savePositionDebounceMs)
        }
        const onHide = () => document.visibilityState === 'hidden' && save()
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && goBack()
        const onUserMove = () => (userMoved = true)

        addEventListener('scroll', onScroll, { passive: true })
        addEventListener('resize', onScroll)
        addEventListener('pagehide', save)
        document.addEventListener('visibilitychange', onHide)
        document.addEventListener('keydown', onKey)
        for (const type of ['wheel', 'touchstart', 'keydown']) addEventListener(type, onUserMove, { passive: true })

        // Resume where you left off. The router resets scroll after render and late fonts shift
        // layout, so the jump repeats until you scroll yourself.
        const saved = loadPosition(id)
        const target = saved?.block ? blocks()[Math.min(saved.block, blocks().length - 1)] : undefined
        const resume = () => {
          if (!target || userMoved) return
          window.scrollTo(0, Math.max(0, target.getBoundingClientRect().top + window.scrollY - readingLine() - 28))
        }
        if (target) {
          requestAnimationFrame(() => requestAnimationFrame(resume))
          document.fonts.ready.then(resume)
          target.dataset.resume = ''
        }
        const markTimer = setTimeout(() => target && delete target.dataset.resume, READER_CONFIG.resumeMarkMs)
        spy()

        onCleanup(() => {
          clearTimeout(saveTimer)
          clearTimeout(markTimer)
          cancelAnimationFrame(spyFrame)
          removeEventListener('scroll', onScroll)
          removeEventListener('resize', onScroll)
          removeEventListener('pagehide', save)
          document.removeEventListener('visibilitychange', onHide)
          document.removeEventListener('keydown', onKey)
          for (const type of ['wheel', 'touchstart', 'keydown']) removeEventListener(type, onUserMove)
        })
      },
    ),
  )

  return (
    <div data-verdict={post().verdict}>
      <nav ref={topBar} aria-label="Article">
        <button type="button" onClick={goBack}>
          Reading list
        </button>
        <span>
          {post().company} / {post().title}
        </span>
        <a href={post().url} target="_blank" rel="noopener">
          Read the original
        </a>
      </nav>

      <Show when={headings().length > 1}>
        <nav aria-label="On this page">
          <For each={headings()}>
            {(h) => (
              <a
                href={`#${h.id}`}
                data-sub={sections().every((s) => s.id !== h.id) || undefined}
                aria-current={active() === h.id ? 'location' : undefined}
                onClick={(e) => {
                  e.preventDefault()
                  jumpTo(h.id)
                }}
              >
                {h.title}
              </a>
            )}
          </For>
        </nav>
      </Show>

      <div ref={body}>
        <header>
          <p>
            {formatScore(post().score)}/10 {post().verdict}
          </p>
          <h1 {...BLOCK}>{post().title}</h1>
          <p>
            <span>{post().company}</span> <time datetime={post().published}>{formatDate(post().published)}</time>
            <Show when={post().minutes}> {post().minutes} min original</Show>
            <Show when={post().level}> {post().level}</Show>
          </p>
          <Show when={post().why}>
            <p {...BLOCK}>{post().why}</p>
          </Show>
          <Show when={post().topics.length}>
            <ul>
              <For each={post().topics}>{(topic) => <li>{topic}</li>}</For>
            </ul>
          </Show>
        </header>

        <For each={sections()}>
          {(s) => (
            <section id={s.id}>
              <h2 {...BLOCK}>{s.title}</h2>
              {s.body()}
            </section>
          )}
        </For>

        <Show when={!hasBreakdown()}>
          <p>The detailed breakdown for this post is still being written.</p>
        </Show>
      </div>

      <SiteFooter />
    </div>
  )
}
