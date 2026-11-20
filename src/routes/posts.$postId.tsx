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
    <main class="mx-auto max-w-[980px] px-4 pt-16 sm:px-6">
      <h1 class="text-[40px] leading-none font-medium tracking-[-0.035em]">Post not found</h1>
      <Link to="/" class="mt-6 inline-block text-sm hover:text-signal">
        ← Reading list
      </Link>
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
              <article id={m.id} class="scroll-mt-20">
                <h3 {...BLOCK}>
                  <span class="text-signal">{String(i() + 1).padStart(2, '0')}</span> {m.name}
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
            <dl {...BLOCK} class="decision">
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
        <dl class="glossary">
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
    <div data-verdict={post().verdict} class="ruled min-h-dvh px-0 sm:px-6 sm:py-10">
      <article class="mx-auto max-w-[980px] bg-paper px-4 pb-12 sm:border sm:border-ink sm:px-10">
        <nav
          ref={topBar}
          aria-label="Article"
          class="sticky top-0 z-10 -mx-4 grid grid-cols-[auto_minmax(0,1fr)_auto] items-baseline gap-4 border-b border-line bg-paper px-4 py-3 text-sm sm:-mx-10 sm:px-10"
        >
          <button type="button" class="cursor-pointer hover:text-signal" onClick={goBack}>
            ← Reading list
          </button>
          <span class="truncate text-center text-muted">
            {post().company} / {post().title}
          </span>
          <a href={post().url} target="_blank" rel="noopener" class="hover:text-signal">
            Read the original ↗
          </a>
        </nav>

        <div ref={body}>
          <header class="pt-8 pb-10 sm:pt-12">
            <h1
              {...BLOCK}
              class="text-[40px] leading-[1.02] font-medium tracking-[-0.035em] underline decoration-[3px] underline-offset-[10px] sm:text-[clamp(44px,6vw,76px)]"
            >
              {post().title}
            </h1>
            <p class="mt-6 flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted tabular-nums">
              <span class="font-semibold" classList={{ 'text-signal': post().verdict === 'Must read', 'text-ink': post().verdict !== 'Must read' }}>
                {formatScore(post().score)} {post().verdict}
              </span>
              <span>{post().company}</span>
              <time datetime={post().published}>{formatDate(post().published)}</time>
              <Show when={post().minutes}>
                <span>{post().minutes} min original</span>
              </Show>
              <Show when={post().level}>
                <span>{post().level}</span>
              </Show>
            </p>
            <Show when={post().why}>
              <p {...BLOCK} class="mt-6 max-w-[36ch] text-[22px] leading-[1.25] font-medium tracking-[-0.01em] sm:text-[24px]">
                {post().why}
              </p>
            </Show>
            <Show when={post().topics.length}>
              <ul class="mt-4 flex flex-wrap gap-x-3 text-[13px] text-muted">
                <For each={post().topics}>{(topic) => <li>{topic}</li>}</For>
              </ul>
            </Show>
          </header>

          <div class="grid grid-cols-1 gap-x-10 md:grid-cols-[200px_minmax(0,1fr)]">
            <Show when={headings().length > 1} fallback={<div />}>
              <nav aria-label="On this page" class="mb-10 self-start text-sm md:sticky md:top-20 md:mb-0">
                <For each={headings()}>
                  {(h) => (
                    <a
                      href={`#${h.id}`}
                      data-sub={sections().every((s) => s.id !== h.id) || undefined}
                      aria-current={active() === h.id ? 'location' : undefined}
                      class="block border-t border-line py-1.5 text-muted hover:text-ink aria-[current=location]:text-ink data-sub:hidden data-sub:pl-3 data-sub:text-[13px] md:data-sub:block"
                      onClick={(e) => {
                        e.preventDefault()
                        jumpTo(h.id)
                      }}
                    >
                      {h.title}
                      <Show when={active() === h.id}>
                        <span aria-hidden="true" class="ml-1.5 inline-block size-1.5 rounded-full bg-signal align-middle" />
                      </Show>
                    </a>
                  )}
                </For>
              </nav>
            </Show>

            <div class="breakdown">
              <For each={sections()}>
                {(s) => (
                  <section id={s.id}>
                    <h2 {...BLOCK}>{s.title}</h2>
                    {s.body()}
                  </section>
                )}
              </For>

              <Show when={!hasBreakdown()}>
                <p class="text-muted">The detailed breakdown for this post is still being written.</p>
              </Show>
            </div>
          </div>
        </div>

        <SiteFooter />
      </article>
    </div>
  )
}
