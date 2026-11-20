import { Link, createFileRoute, useCanGoBack, useNavigate, useRouter } from '@tanstack/solid-router'
import { For, Show, createEffect, createMemo, createSignal, on, onCleanup } from 'solid-js'
import type { JSX } from 'solid-js'
import { SiteFooter } from '../components/site-footer'
import { Button } from '../components/ui/button'
import { Grid } from '../components/ui/grid'
import { Stack } from '../components/ui/stack'
import { Table, TableBody, TableCell, TableHead, TableRow } from '../components/ui/table'
import { Typography } from '../components/ui/typography'
import { formatDate, formatScore } from '../posts/format'
import { getPost } from '../posts/server'
import type { Post } from '../posts/types'
import { BLOCK_ATTRS, READER_CONFIG } from '../reader/constants'
import { loadPosition, savePosition } from '../reader/storage'

export const Route = createFileRoute('/posts/$postId')({
  loader: ({ params }) => getPost({ data: params.postId }),
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData ? `${loaderData.title} | Anurag’s Read` : 'Anurag’s Read' }],
  }),
  notFoundComponent: () => (
    <Stack as="main" align="start" class="mx-auto max-w-245 px-4 pt-16 sm:px-6">
      <Typography as="h1" variant="display" class="leading-none sm:text-[40px]">
        Post not found
      </Typography>
      <Link to="/" class="mt-6 inline-block text-sm hover:text-signal">
        Reading list
      </Link>
    </Stack>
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

const Prose = (props: { sentences: string[]; per?: number }) => {
  const per = () => props.per ?? 3
  const paragraphs = () =>
    Array.from({ length: Math.ceil(props.sentences.length / per()) }, (_, i) =>
      props.sentences.slice(i * per(), (i + 1) * per()).join(' '),
    )
  return (
    <For each={paragraphs()}>
      {(paragraph) => (
        // The last paragraph drops its margin: flex boxes don't collapse it into the section's.
        <Typography {...BLOCK_ATTRS} variant="prose" class="mb-3 last:mb-0">
          {paragraph}
        </Typography>
      )}
    </For>
  )
}

const Marks = (props: { items: string[] }) => (
  <ul class="border-b border-line">
    <For each={props.items}>
      {(item) => (
        <Typography {...BLOCK_ATTRS} as="li" variant="prose" class="max-w-none border-t border-line py-2.5 leading-normal">
          {item}
        </Typography>
      )}
    </For>
  </ul>
)

const jumpTo = (id: string) =>
  document.getElementById(id)?.scrollIntoView({
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    block: 'start',
  })

/** A breakdown section, or nothing when it has no content to show. */
const section = ({ id, title, show, body, subs = [] }: Omit<ArticleSection, 'subs'> & { show: number; subs?: Heading[] }) =>
  show ? [{ id, title, subs, body }] : []

const sectionsFor = (post: Post): ArticleSection[] => {
  const { deep, brief } = post
  if (deep?.architecture.length) {
    const mechanisms = deep.mechanisms.map((m, i) => ({ ...m, id: `s-mech-${i}`, title: m.name }))
    return [
      ...section({ id: 's-context', title: 'Context', show: deep.context.length, body: () => <Prose sentences={deep.context} /> }),
      ...section({ id: 's-arch', title: 'Architecture', show: 1, body: () => <Prose sentences={deep.architecture} /> }),
      ...section({ id: 's-mech', title: 'How it works', show: mechanisms.length, body: () => (
          <For each={mechanisms}>
            {(m, i) => (
              <Stack as="article" id={m.id} class="scroll-mt-20">
                {/* Flex boxes don't collapse margins: 12px here plus the section title's 12px makes the old 24px. */}
                <Typography
                  {...BLOCK_ATTRS}
                  as="h3"
                  variant="title"
                  class="mb-2 leading-tight"
                  classList={{ 'mt-3': i() === 0, 'mt-6': i() > 0 }}
                >
                  {String(i() + 1).padStart(2, '0')} {m.name}
                </Typography>
                <Prose sentences={m.detail} per={4} />
              </Stack>
            )}
          </For>
        ), subs: mechanisms }),
      ...section({ id: 's-dec', title: 'Design decisions', show: deep.decisions.length, body: () => (
        // One body per decision: a rule above each, the rows inside it unruled.
        <Table class="leading-[1.45]">
          <For each={deep.decisions}>
            {(d) => (
              <TableBody {...BLOCK_ATTRS} class="border-t border-line [&>tr]:border-t-0 [&>tr:first-child>*]:pt-2 [&>tr:last-child>*]:pb-2">
                <TableRow>
                  <TableHead scope="row" class="w-30 py-0.5">Chose</TableHead>
                  <TableCell class="py-0.5">{d.choice}</TableCell>
                </TableRow>
                <Show when={d.rejected}>
                  <TableRow>
                    <TableHead scope="row" class="w-30 py-0.5">Instead of</TableHead>
                    <TableCell class="py-0.5">{d.rejected}</TableCell>
                  </TableRow>
                </Show>
                <Show when={d.why}>
                  <TableRow>
                    <TableHead scope="row" class="w-30 py-0.5">Why</TableHead>
                    <TableCell class="py-0.5">{d.why}</TableCell>
                  </TableRow>
                </Show>
              </TableBody>
            )}
          </For>
        </Table>
      ) }),
      ...section({ id: 's-num', title: 'Key numbers', show: deep.numbers.length, body: () => <Marks items={deep.numbers} /> }),
      ...section({ id: 's-fail', title: 'Failures and limits', show: deep.failures.length, body: () => <Marks items={deep.failures} /> }),
      ...section({ id: 's-les', title: 'Lessons you can use', show: deep.lessons.length, body: () => <Marks items={deep.lessons} /> }),
      ...section({ id: 's-glo', title: 'Glossary', show: deep.glossary.length, body: () => (
        <Table class="border-b-0">
          <TableBody>
            <For each={deep.glossary}>
              {(g) => (
                <TableRow {...BLOCK_ATTRS}>
                  <TableHead scope="row" class="w-48 min-w-32 py-2.5 pr-4 font-semibold text-ink">
                    {g.term}
                  </TableHead>
                  <TableCell class="py-2.5">{g.meaning}</TableCell>
                </TableRow>
              )}
            </For>
          </TableBody>
        </Table>
      ) }),
    ]
  }

  if (brief?.approach.length) {
    return [
      ...section({ id: 's-context', title: 'The problem', show: brief.problem.length, body: () => <Prose sentences={brief.problem} /> }),
      ...section({ id: 's-arch', title: 'What they built', show: 1, body: () => <Prose sentences={brief.approach} /> }),
      ...section({ id: 's-num', title: 'Key numbers', show: brief.numbers.length, body: () => <Marks items={brief.numbers} /> }),
      ...section({ id: 's-fail', title: 'Trade-offs and failures', show: brief.tradeoffs.length, body: () => <Marks items={brief.tradeoffs} /> }),
      ...section({ id: 's-les', title: 'Lessons you can use', show: brief.lessons.length, body: () => <Marks items={brief.lessons} /> }),
    ]
  }

  return section({ id: 's-sum', title: 'Summary', show: post.summary.length, body: () => <Marks items={post.summary} /> })
}

function Article() {
  const post = Route.useLoaderData()
  const router = useRouter()
  const navigate = useNavigate()
  const canGoBack = useCanGoBack()
  const [active, setActive] = createSignal<string>()
  let body: HTMLDivElement | undefined
  let topBar: HTMLDivElement | undefined

  const sections = createMemo(() => sectionsFor(post()))
  const headings = createMemo(() => sections().flatMap((s) => [s, ...s.subs]))
  const hasBreakdown = () => !!post().deep?.architecture.length || !!post().brief?.approach.length

  // Going back keeps the list's filters and scroll position; a direct visit has no list to return to.
  const goBack = () => (canGoBack() ? router.history.back() : navigate({ to: '/' }))
  const onKey = (e: KeyboardEvent) => e.key === 'Escape' && goBack()

  const blocks = () => Array.from(body?.querySelectorAll<HTMLElement>('[data-block]') ?? [])
  const readingLine = () => Math.max(0, topBar?.getBoundingClientRect().bottom ?? 0)

  createEffect(
    on(
      () => post().id,
      (id) => {
        let saveTimer: ReturnType<typeof setTimeout> | undefined
        let spyFrame = 0
        let userMoved = false

        const save = () => {
          const line = readingLine() + 8
          savePosition({
            id,
            position: { block: Math.max(0, blocks().findIndex((b) => b.getBoundingClientRect().bottom > line)), t: Date.now() },
          })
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
    <Stack data-verdict={post().verdict} class="ruled min-h-dvh px-0 sm:px-6 sm:py-10">
      <Stack as="article" class="mx-auto w-full max-w-245 bg-paper px-4 pb-12 sm:border sm:border-ink sm:px-10">
        <Grid
          as="nav"
          ref={topBar}
          aria-label="Article"
          class="sticky top-0 z-10 -mx-4 grid-cols-[auto_minmax(0,1fr)_auto] items-baseline gap-4 border-b border-line bg-paper px-4 py-3 text-sm sm:-mx-10 sm:px-10"
        >
          <Button variant="plain" onClick={goBack}>
            Reading list
          </Button>
          <Typography as="span" tone="muted" class="truncate text-center">
            {post().company} / {post().title}
          </Typography>
          <a href={post().url} target="_blank" rel="noopener" class="hover:text-signal">
            Read the original
          </a>
        </Grid>

        <Stack ref={body}>
          <Stack as="header" align="start" class="pt-8 pb-10 sm:pt-12">
            <Typography {...BLOCK_ATTRS} as="h1" variant="display">
              <a
                href={post().url}
                target="_blank"
                rel="noopener"
                class="underline decoration-[3px] underline-offset-10 hover:decoration-signal"
              >
                {post().title}
              </a>
            </Typography>
            <Stack as="p" direction="row" wrap class="mt-6 gap-x-6 gap-y-1 text-sm text-muted tabular-nums">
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
            </Stack>
            <Show when={post().why}>
              <Typography {...BLOCK_ATTRS} variant="lead" class="mt-6 max-w-[36ch]">
                {post().why}
              </Typography>
            </Show>
            <Show when={post().topics.length}>
              <Stack as="ul" direction="row" wrap class="mt-4 gap-x-1.5 text-[13px] text-muted">
                <For each={post().topics}>{(topic) => <li class="not-last:after:content-[',']">{topic}</li>}</For>
              </Stack>
            </Show>
          </Stack>

          <Grid class="gap-x-10 md:grid-cols-[200px_minmax(0,1fr)]">
            <Show when={headings().length > 1} fallback={<Stack />}>
              <Stack as="nav" aria-label="On this page" class="mb-10 self-start text-sm md:sticky md:top-20 md:mb-0">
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
                    </a>
                  )}
                </For>
              </Stack>
            </Show>

            <Stack>
              <For each={sections()}>
                {(s) => (
                  <Stack as="section" id={s.id} class="mb-10 scroll-mt-20">
                    <Typography {...BLOCK_ATTRS} as="h2" variant="small" tone="muted" class="mb-3 border-t border-ink pt-2 font-medium">
                      {s.title}
                    </Typography>
                    {s.body()}
                  </Stack>
                )}
              </For>

              <Show when={!hasBreakdown()}>
                <Typography tone="muted">The detailed breakdown for this post is still being written.</Typography>
              </Show>
            </Stack>
          </Grid>
        </Stack>

        <SiteFooter />
      </Stack>
    </Stack>
  )
}
