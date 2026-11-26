import { Link, createFileRoute, useCanGoBack, useNavigate, useRouter } from '@tanstack/solid-router'
import { For, Show, createEffect, createMemo, createSignal, on, onCleanup, onMount } from 'solid-js'
import type { JSX } from 'solid-js'
import { NarrationPlayer } from '../audio/components/narration-player'
import { SiteBrand } from '../components/site-brand'
import { SiteFooter } from '../components/site-footer'
import { SelectionExplainer } from '../explain/components/selection-explainer'
import { Grid } from '../components/ui/grid'
import { Stack } from '../components/ui/stack'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Typography } from '../components/ui/typography'
import { BREAKPOINTS } from '../lib/constants'
import { revealInRow, scrollToStart } from '../lib/scroll'
import { MAX_SCORE } from '../posts/constants'
import { formatDate, formatScore } from '../posts/format'
import { getPost } from '../posts/server'
import type { Post } from '@anurags-read/core/types'
import { BLOCK_ATTRS, READER_CONFIG } from '../reader/constants'
import { SITE } from '../lib/constants'
import { reader } from '../reader'

export const Route = createFileRoute('/posts/$postId')({
  loader: ({ params }) => getPost({ data: params.postId }),
  head: ({ loaderData, params }) => {
    if (!loaderData) return { meta: [{ title: SITE.name }] }
    const description = loaderData.summary[0] ?? loaderData.why
    return {
      meta: [
        { title: `${loaderData.title} | ${SITE.name}` },
        { name: 'description', content: description },
        { property: 'og:type', content: 'article' },
        { property: 'og:title', content: loaderData.title },
        { property: 'og:description', content: description },
        { property: 'og:url', content: `${SITE.url}/posts/${params.postId}` },
      ],
    }
  },
  notFoundComponent: () => (
    <Stack as="main" align="start" class="mx-auto max-w-340 px-4 pt-16 sm:px-6">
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

const twoDigits = (n: number) => String(n).padStart(2, '0')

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
  // While the page scrolls to a section picked in the index, the spy holds still instead of naming every section passed.
  let jumping = false

  // A pair sits side by side only when both halves exist, so no section is left alone in half the width.
  const sections = createMemo(() => {
    const list = sectionsFor(post())
    const ids = new Set(list.map((s) => s.id))
    const pairs = [['s-context', 's-arch'], ['s-fail', 's-les']]
    return list.map((s) => ({ ...s, half: pairs.some((pair) => pair.includes(s.id) && pair.every((id) => ids.has(id))) }))
  })
  const hasBreakdown = () => !!post().deep?.architecture.length || !!post().brief?.approach.length
  const mustRead = () => post().verdict === 'Must read'
  // The header reads as one sentence in the reading list's two tones: the title in ink, the reason after it in grey.
  const titleStop = () => (/[.?!]$/.test(post().title) ? '' : '.')

  // Going back keeps the list's filters and scroll position; a direct visit has no list to return to.
  const goBack = () => (canGoBack() ? router.history.back() : navigate({ to: '/' }))
  const onKey = (e: KeyboardEvent) => e.key === 'Escape' && goBack()
  const onBrand = (e: MouseEvent) => {
    if (!canGoBack()) return
    e.preventDefault()
    router.history.back()
  }

  const jumpTo = (id: string) => {
    jumping = true
    setActive(id)
    const release = () => (jumping = false)
    addEventListener('scrollend', release, { once: true })
    setTimeout(release, READER_CONFIG.jumpLockMs)
    scrollToStart(document.getElementById(id))
  }

  const blocks = () => Array.from(body?.querySelectorAll<HTMLElement>('[data-block]') ?? [])
  // Below lg the index is a strip stuck to the top, and reading happens under it; from lg it is a column beside the text.
  const readingLine = () => (matchMedia(BREAKPOINTS.lg).matches ? 0 : Math.max(0, index?.getBoundingClientRect().bottom ?? 0))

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
          onActive: (current) => !jumping && setActive(current),
        })
        onCleanup(() => session.close())
      },
    ),
  )

  // On a narrow screen the index scrolls sideways; bring the current section's link into view when it is off the edge.
  createEffect(() => {
    const item = strip?.querySelector<HTMLElement>(`a[href="#${active()}"]`)
    if (strip && item && !matchMedia(BREAKPOINTS.lg).matches) revealInRow({ row: strip, item })
  })

  onMount(() => {
    document.addEventListener('keydown', onKey)
    onCleanup(() => document.removeEventListener('keydown', onKey))
  })

  return (
    <Stack data-verdict={post().verdict} class="mx-auto max-w-340 px-4 pt-5.5 sm:px-6">
      {/* The reading list's header, cell for cell: the brand, a two-tone sentence, and a right-aligned column. */}
      <Grid as="header" colsMd={2} colsLg={4} class="items-start gap-x-6 gap-y-5">
        <SiteBrand onClick={onBrand} />
        <Stack class="rise md:order-last md:col-span-2 lg:order-0">
          <Typography as="div" variant="headline" tone="muted">
            <Typography {...BLOCK_ATTRS} as="h1" class="inline">
              <a href={post().url} target="_blank" rel="noopener" class="text-ink hover:text-signal">
                {post().title}
                {titleStop()}
              </a>
            </Typography>{' '}
            <Show when={post().why}>
              <Typography {...BLOCK_ATTRS} as="span">
                {post().why}
              </Typography>
            </Show>
          </Typography>
          {/* Keyed, so moving to another post builds a new player for its audio. */}
          <Show when={post().audio} keyed>
            {(audioKey) => (
              <NarrationPlayer audioKey={audioKey} title={`${post().title}${titleStop()}`} company={post().company} />
            )}
          </Show>
        </Stack>
        {/* The facts, set like the list's filter column; each label is for screen readers, the values speak for themselves. */}
        <Stack gap="1.5" class="rise text-sm [animation-delay:40ms] md:items-end md:text-right lg:col-start-4">
          <Stack as="dl" gap="1.5" class="md:items-end">
            <Stack direction="row" align="center" gap="2">
              <Typography as="dt" tone="muted">
                Score
              </Typography>
              <span aria-hidden="true" class="relative h-0.5 w-28 overflow-hidden rounded-[1px] bg-line">
                <span
                  class="grow-x absolute inset-y-0 left-0 rounded-[1px] bg-ink"
                  style={{ width: `${(post().score / MAX_SCORE) * 100}%` }}
                />
              </span>
              <Typography as="dd" class="w-7 font-semibold tabular-nums" classList={{ 'text-signal': mustRead() }}>
                {formatScore(post().score)}
              </Typography>
            </Stack>
            <Stack>
              <dt class="sr-only">Verdict</dt>
              <Typography as="dd" classList={{ 'text-signal': mustRead() }}>
                {post().verdict}
              </Typography>
            </Stack>
            <Stack>
              <dt class="sr-only">Blog and date</dt>
              <Typography as="dd" tone="muted">
                {post().company}, <time datetime={post().published}>{formatDate(post().published)}</time>
              </Typography>
            </Stack>
            <Stack>
              <dt class="sr-only">Original length and level</dt>
              <Typography as="dd" tone="muted">
                {post().minutes} min, {post().level.toLowerCase()}
              </Typography>
            </Stack>
            <Stack>
              <dt class="sr-only">Topics</dt>
              <Typography as="dd" tone="muted">
                {post().topics.join(', ')}
              </Typography>
            </Stack>
          </Stack>
          <a href={post().url} target="_blank" rel="noopener" class="inline-block hover:text-signal">
            Read the original
          </a>
        </Stack>
      </Grid>

      <Grid as="main" ref={body} colsLg={4} class="gap-x-6 pt-14 lg:pt-22.5">
        <Show when={sections().length > 1}>
          <Stack
            as="nav"
            ref={index}
            aria-label="On this page"
            class="rise sticky top-0 z-10 -mx-4 border-b border-line bg-paper px-4 [animation-delay:80ms] sm:-mx-6 sm:px-6 lg:top-6 lg:mx-0 lg:self-start lg:border-b-0 lg:bg-transparent lg:px-0"
          >
            <Stack as="ol" ref={strip} direction="row" gap="6" class="overflow-x-auto [scrollbar-width:none] lg:flex-col lg:gap-0 lg:overflow-visible">
              <For each={sections()}>
                {(s, i) => (
                  <li class="lg:border-t lg:border-line">
                    <a
                      href={`#${s.id}`}
                      aria-current={active() === s.id ? 'location' : undefined}
                      class="flex gap-2 py-3 text-sm whitespace-nowrap text-muted hover:text-ink focus-visible:-outline-offset-2 aria-[current=location]:text-ink max-lg:shadow-[inset_0_-2px_0_transparent] max-lg:aria-[current=location]:shadow-[inset_0_-2px_0_var(--color-ink)] lg:py-1.5"
                      onClick={(e) => {
                        e.preventDefault()
                        jumpTo(s.id)
                      }}
                    >
                      <span class="tabular-nums">{twoDigits(i() + 1)}</span>
                      {s.title}
                    </a>
                  </li>
                )}
              </For>
            </Stack>
          </Stack>
        </Show>

        <Grid class="rise gap-x-6 gap-y-16 pt-10 [animation-delay:120ms] md:grid-cols-2 lg:col-span-3 lg:pt-0">
          <For each={sections()}>
            {(s, i) => (
              <Stack as="section" id={s.id} class="scroll-mt-20 lg:scroll-mt-6" classList={{ 'md:col-span-2': !s.half }}>
                {/* The section head in the header's two tones: its number in grey, its name in ink. */}
                <Typography as="header" variant="headline" class="mb-4 border-t border-line pt-3">
                  <Typography as="span" tone="muted" aria-hidden="true" class="tabular-nums">
                    {twoDigits(i() + 1)}
                  </Typography>{' '}
                  <Typography {...BLOCK_ATTRS} as="h2" class="inline">
                    {s.title}
                  </Typography>
                </Typography>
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
      </Grid>

      <SelectionExplainer root={() => body} postId={post().id} />
      <SiteFooter />
    </Stack>
  )
}
