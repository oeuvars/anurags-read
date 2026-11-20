import { Link, createFileRoute, useCanGoBack, useNavigate, useRouter } from '@tanstack/solid-router'
import { For, Show, createEffect, createMemo, createSignal, on, onCleanup, onMount } from 'solid-js'
import type { JSX } from 'solid-js'
import { SiteFooter } from '../components/site-footer'
import { Button } from '../components/ui/button'
import { Grid } from '../components/ui/grid'
import { Stack } from '../components/ui/stack'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Typography } from '../components/ui/typography'
import { scrollToStart } from '../lib/scroll'
import { MAX_SCORE, VERDICT_BANDS } from '../posts/constants'
import { formatDate, formatScore } from '../posts/format'
import { getPost } from '../posts/server'
import type { Post, Verdict } from '../posts/types'
import { BLOCK_ATTRS } from '../reader/constants'
import { reader } from '../reader'

export const Route = createFileRoute('/posts/$postId')({
  loader: ({ params }) => getPost({ data: params.postId }),
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData ? `${loaderData.title} | Anurag’s Read` : 'Anurag’s Read' }],
  }),
  notFoundComponent: () => (
    <Stack as="main" align="start" class="mx-auto max-w-280 px-4 pt-16 sm:px-10">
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

interface ArticleSection {
  id: string
  title: string
  body: () => JSX.Element
  /** Sits beside its partner on wide screens: context with architecture, failures with lessons. */
  half?: boolean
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

/** Ruled rows. With `figures`, the numbers are set in ink and the sentence around them in grey. */
const Marks = (props: { items: string[]; figures?: boolean }) => (
  <ul class="border-b border-line">
    <For each={props.items}>
      {(item) => (
        <Typography
          {...BLOCK_ATTRS}
          as="li"
          variant="prose"
          tone={props.figures ? 'muted' : 'inherit'}
          class="max-w-none border-t border-line py-2.5 leading-normal"
        >
          <Show when={props.figures} fallback={item}>
            {/* split with a capture group puts each number at an odd index. */}
            <For each={item.split(/(\d[\d,.]*\d|\d)/)}>
              {(part, i) => (i() % 2 ? <span class="font-semibold text-ink tabular-nums">{part}</span> : part)}
            </For>
          </Show>
        </Typography>
      )}
    </For>
  </ul>
)

/** Where a score sits along the score line, as a CSS length. */
const at = (score: number) => `${(score / MAX_SCORE) * 100}%`

/** The score on a 0 to 10 line, the four verdict bands spaced under it, Must read always in red. */
const ScoreLine = (props: { score: number; verdict: Verdict }) => {
  const bands = VERDICT_BANDS.toReversed().map((band, i, all) => ({ ...band, max: all[i + 1]?.min ?? MAX_SCORE }))
  const ticks = [...bands.map((band) => band.min), MAX_SCORE]
  return (
    <Stack as="figure" class="col-span-12 bg-paper px-6 py-4 max-sm:px-0">
      {/* The drawing repeats what the caption says, so screen readers get the caption alone. */}
      <Stack aria-hidden="true" class="relative mx-3 h-14">
        <Typography as="span" variant="small" class="absolute top-0 -translate-x-1/2 font-semibold tabular-nums" style={{ left: at(props.score) }}>
          {formatScore(props.score)}
        </Typography>
        <span class="absolute inset-x-0 top-8.5 h-px bg-ink" />
        <For each={ticks}>
          {(tick) => (
            <>
              <span class="absolute top-7 h-3.25 w-px bg-ink" style={{ left: at(tick) }} />
              <Typography as="span" variant="caption" tone="muted" class="absolute top-10.5 -translate-x-1/2 tabular-nums" style={{ left: at(tick) }}>
                {tick}
              </Typography>
            </>
          )}
        </For>
        <span
          class="absolute top-4.5 h-4.25 w-0.75 -translate-x-1/2"
          classList={{ 'bg-signal': props.verdict === 'Must read', 'bg-ink': props.verdict !== 'Must read' }}
          style={{ left: at(props.score) }}
        />
      </Stack>
      <Stack as="figcaption" direction="row" class="mx-3 mt-1 text-[13px] text-muted">
        <For each={bands}>
          {(band) => (
            <span
              class="shrink-0 border-l border-line px-2 py-1 first:border-l-0 first:pl-0"
              classList={{ 'font-semibold text-ink': band.verdict === props.verdict, 'text-signal': band.verdict === 'Must read' }}
              style={{ width: at(band.max - band.min) }}
            >
              {band.verdict}
            </span>
          )}
        </For>
        <span class="sr-only">
          {formatScore(props.score)} out of {MAX_SCORE}, in the {props.verdict} band.
        </span>
      </Stack>
    </Stack>
  )
}

const twoDigits = (n: number) => String(n).padStart(2, '0')

const jumpTo = (id: string) => scrollToStart(document.getElementById(id))

/** A breakdown section, or nothing when it has no content to show. */
const section = ({ id, title, show, body }: Omit<ArticleSection, 'half'> & { show: number }) => (show ? [{ id, title, body }] : [])

const sectionsFor = (post: Post): ArticleSection[] => {
  const { deep, brief } = post
  if (deep?.architecture.length) {
    const mechanisms = deep.mechanisms.map((m, i) => ({ ...m, id: `s-mech-${i}` }))
    return [
      ...section({ id: 's-context', title: 'Context', show: deep.context.length, body: () => <Prose sentences={deep.context} /> }),
      ...section({ id: 's-arch', title: 'Architecture', show: 1, body: () => <Prose sentences={deep.architecture} /> }),
      ...section({ id: 's-mech', title: 'Mechanisms', show: mechanisms.length, body: () => (
        <Grid class="gap-10 md:grid-cols-2">
          <For each={mechanisms}>
            {(m, i) => (
              <Stack as="article" id={m.id} class="scroll-mt-20 border-t border-line pt-3 md:last:odd:col-span-2">
                <Typography as="span" variant="small" tone="muted" class="tabular-nums">
                  M{i() + 1}
                </Typography>
                <Typography {...BLOCK_ATTRS} as="h3" variant="title" class="mt-1 mb-2">
                  {m.name}
                </Typography>
                <Prose sentences={m.detail} per={4} />
              </Stack>
            )}
          </For>
        </Grid>
      ) }),
      ...section({ id: 's-dec', title: 'Design decisions', show: deep.decisions.length, body: () => (
        // Under 640px each decision restacks into lines, and the empty "instead of" cells drop out.
        <Table class="leading-[1.45]">
          <TableHeader class="max-sm:hidden">
            <TableRow class="border-t-0">
              <TableHead scope="col" class="pb-2">No.</TableHead>
              <TableHead scope="col" class="pb-2">Chose</TableHead>
              <TableHead scope="col" class="pb-2">Instead of</TableHead>
              <TableHead scope="col" class="pb-2">Why</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <For each={deep.decisions}>
              {(d, i) => (
                <TableRow {...BLOCK_ATTRS} class="max-sm:block max-sm:py-2">
                  <TableCell class="w-12 py-3 text-muted tabular-nums max-sm:block max-sm:w-auto max-sm:py-0.5">D{i() + 1}</TableCell>
                  <TableHead scope="row" class="w-[32%] py-3 font-semibold text-ink max-sm:block max-sm:w-auto max-sm:py-0.5">
                    {d.choice}
                  </TableHead>
                  <TableCell class="w-[22%] py-3 pr-6 text-muted max-sm:block max-sm:w-auto max-sm:py-0.5 max-sm:empty:hidden max-sm:before:content-['Instead_of_']">
                    {d.rejected}
                  </TableCell>
                  <TableCell class="py-3 max-sm:block max-sm:py-0.5">{d.why}</TableCell>
                </TableRow>
              )}
            </For>
          </TableBody>
        </Table>
      ) }),
      ...section({ id: 's-num', title: 'Key numbers', show: deep.numbers.length, body: () => <Marks items={deep.numbers} figures /> }),
      ...section({ id: 's-fail', title: 'Failures and limits', show: deep.failures.length, body: () => <Marks items={deep.failures} /> }),
      ...section({ id: 's-les', title: 'Lessons you can use', show: deep.lessons.length, body: () => <Marks items={deep.lessons} /> }),
      ...section({ id: 's-glo', title: 'Glossary', show: deep.glossary.length, body: () => (
        <Table>
          <TableBody>
            <For each={deep.glossary}>
              {(g) => (
                <TableRow {...BLOCK_ATTRS}>
                  <TableHead scope="row" class="w-[32%] min-w-32 py-2.5 pr-4 font-semibold text-ink">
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
      ...section({ id: 's-num', title: 'Key numbers', show: brief.numbers.length, body: () => <Marks items={brief.numbers} figures /> }),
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
  let index: HTMLDivElement | undefined
  let strip: HTMLDivElement | undefined

  // A pair sits side by side only when both halves exist, so no section is left alone in half the width.
  const sections = createMemo(() => {
    const list = sectionsFor(post())
    const ids = new Set(list.map((s) => s.id))
    const pairs = [['s-context', 's-arch'], ['s-fail', 's-les']]
    return list.map((s) => ({ ...s, half: pairs.some((pair) => pair.includes(s.id) && pair.every((id) => ids.has(id))) }))
  })
  const hasBreakdown = () => !!post().deep?.architecture.length || !!post().brief?.approach.length
  const mustRead = () => post().verdict === 'Must read'
  // The reason reads in two tones, as the reading list's header does: its first sentence in ink, the rest in grey.
  const why = () => {
    const [first, ...rest] = post().why.split(/(?<=\.)\s+/)
    return { first, rest: rest.join(' ') }
  }

  // Going back keeps the list's filters and scroll position; a direct visit has no list to return to.
  const goBack = () => (canGoBack() ? router.history.back() : navigate({ to: '/' }))
  const onKey = (e: KeyboardEvent) => e.key === 'Escape' && goBack()

  const blocks = () => Array.from(body?.querySelectorAll<HTMLElement>('[data-block]') ?? [])
  // The sticky section index is the top edge of the reading area once it has stuck.
  const readingLine = () => Math.max(0, index?.getBoundingClientRect().bottom ?? 0)

  // One reading session per article: scroll spy, saved position and resume. A new post id closes the old one.
  createEffect(
    on(
      () => post().id,
      (id) => {
        const session = reader.openSession({
          id,
          blocks,
          readingLine,
          headingIds: () => sections().map((s) => s.id),
          onActive: setActive,
        })
        onCleanup(() => session.close())
      },
    ),
  )

  // On a narrow screen the index scrolls sideways; keep the current section's link in view.
  createEffect(() => {
    const link = strip?.querySelector<HTMLElement>(`a[href="#${active()}"]`)
    if (strip && link) strip.scrollTo({ left: link.offsetLeft - strip.offsetLeft })
  })

  onMount(() => {
    document.addEventListener('keydown', onKey)
    onCleanup(() => document.removeEventListener('keydown', onKey))
  })

  return (
    <Stack data-verdict={post().verdict} class="min-h-dvh">
      <Stack as="nav" aria-label="Article" class="border-b border-line">
        <Stack direction="row" align="center" justify="between" class="mx-auto min-h-12 w-full max-w-280 px-4 text-sm sm:px-10">
          <Button variant="plain" onClick={goBack}>
            Reading list
          </Button>
          <a href={post().url} target="_blank" rel="noopener" class="hover:text-signal">
            Read the original
          </a>
        </Stack>
      </Stack>

      <Stack as="main" ref={body} class="mx-auto w-full max-w-280 px-4 sm:px-10">
        {/* The title block: the grid's 1px gap over the line colour draws the rules between its cells. */}
        <Grid as="header" class="mt-10 grid-cols-12 gap-px border-y border-ink bg-line">
          <Stack class="col-span-12 bg-paper p-6 max-sm:px-0 md:col-span-9">
            <Typography {...BLOCK_ATTRS} as="h1" class="max-w-[20ch] text-[40px] leading-[1.02] font-medium tracking-[-0.035em] sm:text-[48px] lg:text-[56px]">
              <a
                href={post().url}
                target="_blank"
                rel="noopener"
                class="underline decoration-[3px] underline-offset-[0.13em] hover:decoration-signal"
              >
                {post().title}
              </a>
            </Typography>
          </Stack>
          <Stack justify="end" class="col-span-12 bg-paper p-6 max-sm:px-0 md:col-span-3">
            <Typography class="text-[64px] leading-[0.9] font-medium tracking-[-0.04em] tabular-nums" classList={{ 'text-signal': mustRead() }}>
              {formatScore(post().score)}
            </Typography>
            <Typography class="mt-2 font-semibold" classList={{ 'text-signal': mustRead() }}>
              {post().verdict}
            </Typography>
          </Stack>
          <Grid as="dl" class="col-span-12 grid-cols-2 gap-px bg-line md:grid-cols-6">
            <Stack class="bg-paper px-6 py-3 max-sm:pl-0">
              <Typography as="dt" variant="caption" tone="muted">Blog</Typography>
              <Typography as="dd" class="mt-0.5">{post().company}</Typography>
            </Stack>
            <Stack class="bg-paper px-6 py-3">
              <Typography as="dt" variant="caption" tone="muted">Published</Typography>
              <Typography as="dd" class="mt-0.5">
                <time datetime={post().published}>{formatDate(post().published)}</time>
              </Typography>
            </Stack>
            <Show when={post().minutes}>
              <Stack class="bg-paper px-6 py-3 max-sm:pl-0">
                <Typography as="dt" variant="caption" tone="muted">Original</Typography>
                <Typography as="dd" class="mt-0.5 tabular-nums">{post().minutes} min</Typography>
              </Stack>
            </Show>
            <Show when={post().level}>
              <Stack class="bg-paper px-6 py-3">
                <Typography as="dt" variant="caption" tone="muted">Level</Typography>
                <Typography as="dd" class="mt-0.5">{post().level}</Typography>
              </Stack>
            </Show>
            <Show when={post().topics.length}>
              <Stack class="col-span-2 bg-paper px-6 py-3 max-sm:pl-0">
                <Typography as="dt" variant="caption" tone="muted">Topics</Typography>
                <Typography as="dd" class="mt-0.5">{post().topics.join(', ')}</Typography>
              </Stack>
            </Show>
          </Grid>
          <ScoreLine score={post().score} verdict={post().verdict} />
          <Show when={post().why}>
            <Stack class="col-span-12 bg-paper p-6 max-sm:px-0">
              <Typography {...BLOCK_ATTRS} variant="lead" class="max-w-[52ch]">
                {why().first}
                <Show when={why().rest}>
                  {' '}
                  <span class="text-muted">{why().rest}</span>
                </Show>
              </Typography>
            </Stack>
          </Show>
        </Grid>

        <Show when={sections().length > 1}>
          <Stack as="nav" ref={index} aria-label="On this page" class="sticky top-0 z-10 mt-10 border-b border-line bg-paper">
            <Stack as="ol" ref={strip} direction="row" gap="6" class="overflow-x-auto [scrollbar-width:none]">
              <For each={sections()}>
                {(s, i) => (
                  <li>
                    <a
                      href={`#${s.id}`}
                      aria-current={active() === s.id ? 'location' : undefined}
                      class="flex gap-2 py-3 text-sm whitespace-nowrap shadow-[inset_0_-2px_0_transparent] hover:text-signal aria-[current=location]:shadow-[inset_0_-2px_0_var(--color-ink)]"
                      onClick={(e) => {
                        e.preventDefault()
                        jumpTo(s.id)
                      }}
                    >
                      <span class="text-muted tabular-nums">{twoDigits(i() + 1)}</span>
                      {s.title}
                    </a>
                  </li>
                )}
              </For>
            </Stack>
          </Stack>
        </Show>

        <Grid class="gap-x-10 gap-y-16 pt-16 md:grid-cols-2">
          <For each={sections()}>
            {(s, i) => (
              <Stack as="section" id={s.id} class="scroll-mt-20" classList={{ 'md:col-span-2': !s.half }}>
                <Stack as="header" direction="row" align="baseline" gap="3" class="mb-4 border-t border-ink pt-2">
                  <Typography as="span" variant="small" tone="muted" aria-hidden="true" class="tabular-nums">
                    {twoDigits(i() + 1)}
                  </Typography>
                  <Typography {...BLOCK_ATTRS} as="h2" variant="headline">
                    {s.title}
                  </Typography>
                </Stack>
                {s.body()}
              </Stack>
            )}
          </For>

          <Show when={!hasBreakdown()}>
            <Typography tone="muted" class="md:col-span-2">
              The detailed breakdown for this post is still being written.
            </Typography>
          </Show>
        </Grid>

        <SiteFooter />
      </Stack>
    </Stack>
  )
}
