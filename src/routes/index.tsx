import { Link, createFileRoute, stripSearchParams, useNavigate } from '@tanstack/solid-router'
import type { SearchSchemaInput } from '@tanstack/solid-router'
import { For, Show, createEffect, createMemo, createSignal, on, onCleanup, onMount, untrack } from 'solid-js'
import { SiteFooter } from '../components/site-footer'
import { Button, buttonVariants } from '../components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '../components/ui/collapsible'
import { Grid } from '../components/ui/grid'
import { Slider, SliderFill, SliderLabel, SliderThumb, SliderTrack, SliderValueLabel } from '../components/ui/slider'
import { Stack } from '../components/ui/stack'
import { Table, TableBody, TableCell, TableRow } from '../components/ui/table'
import { TextField, TextFieldInput, TextFieldLabel } from '../components/ui/text-field'
import { Toggle } from '../components/ui/toggle'
import { ToggleGroup, ToggleGroupItem } from '../components/ui/toggle-group'
import { Typography } from '../components/ui/typography'
import { LIST_CONFIG, LIST_DEFAULTS, MUST_READ_MIN, SORT_OPTIONS, SOURCES } from '../posts/constants'
import { formatDate, formatScore, formatYear } from '../posts/format'
import { getPosts } from '../posts/server'
import type { ListSearch, PostSummary } from '../posts/types'
import { loadReadMarks, readMarks, toggleRead } from '../reader/storage'

export const Route = createFileRoute('/')({
  // The SearchSchemaInput input type makes every param optional on links to "/"; values are still unchecked URL input.
  validateSearch: (search: Partial<ListSearch> & SearchSchemaInput): ListSearch => ({
    blogs: Array.isArray(search.blogs)
      ? search.blogs.filter((b) => SOURCES.some((s) => s.company === b))
      : LIST_DEFAULTS.blogs,
    min:
      typeof search.min === 'number' && search.min >= 0 && search.min <= 10 ? search.min : LIST_DEFAULTS.min,
    sort: SORT_OPTIONS.find((s) => s.sort === search.sort)?.sort ?? LIST_DEFAULTS.sort,
    q: typeof search.q === 'string' ? search.q : LIST_DEFAULTS.q,
    hideRead: search.hideRead === true,
  }),
  search: { middlewares: [stripSearchParams(LIST_DEFAULTS)] },
  loader: () => getPosts(),
  component: ReadingList,
})

function ReadingList() {
  const posts = Route.useLoaderData()
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  let listHeading: HTMLHeadingElement | undefined
  let sentinel: HTMLDivElement | undefined
  let searchTimer: ReturnType<typeof setTimeout> | undefined

  const update = (patch: Partial<ListSearch>) =>
    navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true, resetScroll: false })

  const mustReads = createMemo(() => posts().filter((p) => p.score >= MUST_READ_MIN).length)

  const rows = createMemo(() => {
    const { blogs, min, sort, q, hideRead } = search()
    const needle = q.trim().toLowerCase()
    const read = readMarks()
    return posts()
      .filter(
        (p) =>
          (!blogs.length || blogs.includes(p.company)) &&
          p.score >= min &&
          !(hideRead && read[p.id]) &&
          (!needle ||
            [p.title, p.why, p.company, ...p.topics, ...p.summary].join(' ').toLowerCase().includes(needle)),
      )
      .sort((a, b) =>
        sort === 'date'
          ? b.published.localeCompare(a.published) || b.score - a.score
          : b.score - a.score || b.published.localeCompare(a.published),
      )
  })

  // Rows arrive best first, so blogs come out ordered by their best matching post.
  const groups = createMemo(() =>
    rows().reduce((acc, post) => {
      const group = acc.get(post.company)
      if (group) group.push(post)
      else acc.set(post.company, [post])
      return acc
    }, new Map<string, PostSummary[]>()),
  )

  // Filter changes start the list over at one page; marking a post as read keeps the current length.
  const [limit, setLimit] = createSignal(LIST_CONFIG.pageSize)
  const filterKey = createMemo(() => JSON.stringify(search()))
  createEffect(on(filterKey, () => setLimit(LIST_CONFIG.pageSize), { defer: true }))
  const shown = createMemo(() => rows().slice(0, limit()))
  const loadMore = () => setLimit((n) => Math.min(rows().length, n + LIST_CONFIG.pageSize))

  const toggleBlog = (company: string) => {
    const { blogs } = search()
    update({ blogs: blogs.includes(company) ? blogs.filter((b) => b !== company) : [...blogs, company] })
  }

  const scrollToList = () =>
    listHeading?.scrollIntoView({
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      block: 'start',
    })

  onMount(() => {
    loadReadMarks()
    const observer = new IntersectionObserver(
      (entries) => entries.some((e) => e.isIntersecting) && loadMore(),
      { rootMargin: `0px 0px ${LIST_CONFIG.loadAheadPx}px 0px` },
    )
    if (sentinel) observer.observe(sentinel)
    onCleanup(() => {
      observer.disconnect()
      clearTimeout(searchTimer)
    })
  })

  return (
    <Stack class="mx-auto max-w-[1360px] px-4 pt-[22px] sm:px-6">
      <Grid as="header" colsMd={2} colsLg={4} class="items-start gap-x-6 gap-y-5">
        <Link to="/" class="w-fit">
          <Stack as="span" direction="row" align="center" gap="2.5">
            <span aria-hidden="true" class="size-[22px] shrink-0 rounded-full bg-signal" />
            <Typography as="span" variant="brand">
              Anurag’s Read
            </Typography>
          </Stack>
        </Link>

        <Typography as="div" variant="headline" tone="muted" class="md:order-last md:col-span-2 lg:order-none">
          <h1 class="inline">
            <Button variant="plain" onClick={() => update({ min: MUST_READ_MIN, sort: 'score' }).then(scrollToList)}>
              {mustReads()} must-reads
            </Button>{' '}
            across {SOURCES.length} engineering blogs:
          </h1>{' '}
          <span role="group" aria-label="Blogs">
            <For each={SOURCES}>
              {(source, i) => (
                <>
                  <Toggle
                    pressed={search().blogs.includes(source.company)}
                    onChange={() => toggleBlog(source.company)}
                  >
                    {source.company}
                  </Toggle>
                  {i() < SOURCES.length - 1 ? ', ' : '.'}
                </>
              )}
            </For>
          </span>
        </Typography>

        <Stack as="section" aria-label="Filters" gap="1.5" class="text-sm md:items-end md:text-right lg:col-start-4">
          <TextField
            class="w-full md:max-w-[240px]"
            defaultValue={untrack(() => search().q)}
            onChange={(q) => {
              clearTimeout(searchTimer)
              searchTimer = setTimeout(() => update({ q }), LIST_CONFIG.searchDebounceMs)
            }}
          >
            <TextFieldLabel class="sr-only">Search posts</TextFieldLabel>
            <TextFieldInput type="search" placeholder="Search" class="md:text-right" />
          </TextField>
          <ToggleGroup
            aria-label="Sort"
            value={search().sort}
            // A sort is always picked: pressing the current one again keeps it.
            onChange={(sort) => {
              const option = SORT_OPTIONS.find((o) => o.sort === sort)
              if (option) update({ sort: option.sort })
            }}
            class="flex-wrap gap-x-3 gap-y-1.5 md:flex-col md:items-end"
          >
            <For each={SORT_OPTIONS}>{(option) => <ToggleGroupItem value={option.sort}>{option.label}</ToggleGroupItem>}</For>
          </ToggleGroup>
          <Slider
            minValue={0}
            maxValue={10}
            step={0.5}
            value={[search().min]}
            onChange={([min]) => min !== undefined && update({ min })}
            getValueLabel={({ values }) => formatScore(values[0] ?? 0)}
            class="gap-2"
          >
            <SliderLabel>Min score</SliderLabel>
            <SliderTrack class="w-28">
              <SliderFill />
              <SliderThumb />
            </SliderTrack>
            <SliderValueLabel class="w-7" />
          </Slider>
          <Toggle pressed={search().hideRead} onChange={(hideRead) => update({ hideRead })}>
            Hide read
          </Toggle>
          <Show when={search().blogs.length}>
            <Button onClick={() => update({ blogs: [] })}>All blogs</Button>
          </Show>
          <Show when={posts().length}>
            <Typography tone="muted" numeric>
              {rows().length} of {posts().length} posts
            </Typography>
          </Show>
        </Stack>
      </Grid>

      <Stack as="main" class="pt-14 lg:pt-[90px]">
        <h2 ref={listHeading} class="sr-only">
          Reading list
        </h2>

        <Show
          when={rows().length}
          fallback={
            <Typography tone="muted" class="border-t border-line py-4">
              {posts().length ? 'Nothing matches these filters' : 'No posts yet'}
            </Typography>
          }
        >
          <Show
            when={search().sort === 'blog'}
            fallback={
              <ol class="swap border-b border-line">
                <For each={shown()}>{(post) => <PostRow post={post} />}</For>
              </ol>
            }
          >
            <Grid colsMd={2} colsLg={4} class="swap gap-x-6 gap-y-9">
              <For each={[...groups()]}>
                {([company, group]) => (
                  <Stack as="section" aria-label={company}>
                    <Typography as="h3" variant="caption" tone="muted" class="flex justify-between pb-2 font-medium">
                      <span>{company}</span>
                      <span class="tabular-nums">{group.length}</span>
                    </Typography>
                    <Table>
                      <TableBody>
                        <For each={group.slice(0, LIST_CONFIG.perBlog)}>{(post) => <IndexRow post={post} />}</For>
                      </TableBody>
                    </Table>
                    <Show when={group.length > LIST_CONFIG.perBlog}>
                      <Button
                        class="self-start pt-1.5 text-[13px]"
                        onClick={() => update({ blogs: [company], sort: 'score' }).then(scrollToList)}
                      >
                        See all {group.length}
                      </Button>
                    </Show>
                  </Stack>
                )}
              </For>
            </Grid>
          </Show>
        </Show>

        <Stack
          ref={sentinel}
          direction="row"
          justify="between"
          hidden={search().sort === 'blog' || shown().length >= rows().length}
          class="py-4 text-[13px] text-muted"
        >
          <span>
            Showing {shown().length} of {rows().length}
          </span>
          <Button onClick={loadMore}>Load more</Button>
        </Stack>

        <SiteFooter />
      </Stack>
    </Stack>
  )
}

/** One row in the by-blog view: score, title, year. The title's link covers the whole row. */
function IndexRow(props: { post: PostSummary }) {
  return (
    <TableRow class="relative hover:text-signal" classList={{ 'text-muted': !!readMarks()[props.post.id] }}>
      <TableCell
        class="w-9 pr-2.5 font-semibold tabular-nums"
        classList={{ 'text-signal': props.post.verdict === 'Must read' }}
      >
        {formatScore(props.post.score)}
      </TableCell>
      <TableCell class="py-[7px] pr-2.5">
        <Link to="/posts/$postId" params={{ postId: props.post.id }} class="after:absolute after:inset-0">
          {props.post.title}
        </Link>
      </TableCell>
      <TableCell class="w-px text-right whitespace-nowrap">
        <Typography as="time" datetime={props.post.published} variant="caption" tone="muted" numeric>
          {formatYear(props.post.published)}
        </Typography>
      </TableCell>
    </TableRow>
  )
}

function PostRow(props: { post: PostSummary }) {
  const [summaryOpen, setSummaryOpen] = createSignal(false)
  const isRead = () => !!readMarks()[props.post.id]

  return (
    <Grid
      as="li"
      colsLg={4}
      data-verdict={props.post.verdict}
      data-read={isRead() || undefined}
      class="grid-cols-[4.5rem_minmax(0,1fr)] gap-x-6 border-t border-line py-4"
    >
      <Typography class="font-semibold" numeric>
        <span classList={{ 'text-signal': props.post.verdict === 'Must read' }}>{formatScore(props.post.score)}</span>
        <span class="sr-only">{props.post.verdict}</span>
      </Typography>
      <Collapsible open={summaryOpen()} onOpenChange={setSummaryOpen} class="lg:col-span-2">
        <Typography as="h3" variant="title">
          <Link
            to="/posts/$postId"
            params={{ postId: props.post.id }}
            class="hover:text-signal"
            classList={{ 'text-muted': isRead() }}
          >
            {props.post.title}
          </Link>
        </Typography>
        <Show when={props.post.why}>
          <Typography tone="muted" class="mt-1.5 max-w-[62ch]">
            {props.post.why}
          </Typography>
        </Show>
        <Show when={props.post.topics.length}>
          <Stack as="ul" direction="row" wrap class="mt-2 gap-x-1.5 text-[13px] text-muted">
            <For each={props.post.topics}>{(topic) => <li class="not-last:after:content-[',']">{topic}</li>}</For>
          </Stack>
        </Show>
        <Stack direction="row" gap="4" class="mt-2.5 text-[13px]">
          <Show when={props.post.summary.length}>
            <CollapsibleTrigger class={buttonVariants({ variant: 'underline' })}>
              {summaryOpen() ? 'Hide summary' : 'Summarize'}
            </CollapsibleTrigger>
          </Show>
          <Toggle variant="underline" pressed={isRead()} onChange={() => toggleRead(props.post.id)}>
            {isRead() ? 'Read' : 'Mark as read'}
          </Toggle>
        </Stack>
        <CollapsibleContent as="ul" class="enter mt-3 max-w-[66ch] border-b border-line">
          <For each={props.post.summary}>{(sentence) => <li class="border-t border-line py-2">{sentence}</li>}</For>
        </CollapsibleContent>
      </Collapsible>
      <Stack as="p" class="col-start-2 mt-2 text-[13px] text-muted tabular-nums lg:col-start-auto lg:mt-0 lg:text-right">
        <span class="text-ink">{props.post.company}</span>
        <time datetime={props.post.published}>{formatDate(props.post.published)}</time>
        <Show when={props.post.minutes}>
          <span>{props.post.minutes} min</span>
        </Show>
        <Show when={props.post.level}>
          <span>{props.post.level}</span>
        </Show>
      </Stack>
    </Grid>
  )
}
