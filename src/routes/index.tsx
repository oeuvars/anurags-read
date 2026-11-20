import { Link, createFileRoute, stripSearchParams, useNavigate } from '@tanstack/solid-router'
import type { SearchSchemaInput } from '@tanstack/solid-router'
import { For, Show, createEffect, createMemo, createSignal, on, onCleanup, onMount, untrack } from 'solid-js'
import SiteFooter from '../components/SiteFooter'
import { LIST_CONFIG, LIST_DEFAULTS, MUST_READ_MIN, SOURCES } from '../posts/constants'
import { formatDate, formatScore, formatYear } from '../posts/format'
import { getPosts } from '../posts/server'
import type { ListSearch, PostSummary, Sort } from '../posts/types'
import { loadReadMarks, readMarks, toggleRead } from '../reader/storage'

const SORTS: ReadonlyArray<{ sort: Sort; label: string }> = [
  { sort: 'blog', label: 'By blog' },
  { sort: 'score', label: 'Top scored' },
  { sort: 'date', label: 'Newest' },
]

const TOGGLE = 'cursor-pointer whitespace-nowrap text-muted hover:text-ink aria-pressed:text-ink'

export const Route = createFileRoute('/')({
  // The SearchSchemaInput input type makes every param optional on links to "/"; values are still unchecked URL input.
  validateSearch: (search: Partial<ListSearch> & SearchSchemaInput): ListSearch => ({
    blogs: Array.isArray(search.blogs)
      ? search.blogs.filter((b) => SOURCES.some((s) => s.company === b))
      : LIST_DEFAULTS.blogs,
    min:
      typeof search.min === 'number' && search.min >= 0 && search.min <= 10 ? search.min : LIST_DEFAULTS.min,
    sort: SORTS.find((s) => s.sort === search.sort)?.sort ?? LIST_DEFAULTS.sort,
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
    <div class="mx-auto max-w-[1360px] px-4 pt-[22px] sm:px-6">
      <header class="grid grid-cols-1 items-start gap-x-6 gap-y-5 md:grid-cols-2 lg:grid-cols-4">
        <Link to="/" class="flex items-center gap-2.5 text-[28px] leading-none font-semibold tracking-[-0.02em]">
          <span aria-hidden="true" class="size-[22px] shrink-0 rounded-full bg-signal" />
          Anurag’s Read
        </Link>

        <div class="text-[24px] leading-[1.15] font-semibold tracking-[-0.02em] text-muted sm:text-[28px] sm:leading-[1.12] md:order-last md:col-span-2 lg:order-none">
          <h1 class="inline">
            <button
              type="button"
              class="cursor-pointer text-ink hover:text-signal"
              onClick={() => update({ min: MUST_READ_MIN, sort: 'score' }).then(scrollToList)}
            >
              {mustReads()} must-reads
            </button>{' '}
            across {SOURCES.length} engineering blogs:
          </h1>{' '}
          <span role="group" aria-label="Blogs">
            <For each={SOURCES}>
              {(source, i) => (
                <>
                  <button
                    type="button"
                    class={TOGGLE}
                    aria-pressed={search().blogs.includes(source.company)}
                    onClick={() => toggleBlog(source.company)}
                  >
                    {source.company}
                  </button>
                  {i() < SOURCES.length - 1 ? ', ' : '.'}
                </>
              )}
            </For>
          </span>
        </div>

        <section aria-label="Filters" class="flex flex-col gap-1.5 text-sm md:items-end md:text-right lg:col-start-4">
          <input
            type="search"
            placeholder="Search"
            aria-label="Search posts"
            class="w-full border-b border-line bg-transparent py-1 placeholder:text-muted focus:border-ink md:max-w-[240px] md:text-right"
            value={untrack(() => search().q)}
            onInput={(e) => {
              const q = e.currentTarget.value
              clearTimeout(searchTimer)
              searchTimer = setTimeout(() => update({ q }), LIST_CONFIG.searchDebounceMs)
            }}
          />
          <div role="group" aria-label="Sort" class="flex flex-wrap gap-x-3 gap-y-1.5 md:flex-col md:items-end">
            <For each={SORTS}>
              {(option) => (
                <button
                  type="button"
                  class={TOGGLE}
                  aria-pressed={search().sort === option.sort}
                  onClick={() => update({ sort: option.sort })}
                >
                  {option.label}
                </button>
              )}
            </For>
          </div>
          <label class="flex items-center gap-2 text-muted">
            Min score
            <input
              type="range"
              min="0"
              max="10"
              step="0.5"
              class="range w-28"
              style={{ '--fill': `${search().min * 10}%` }}
              value={search().min}
              onInput={(e) => update({ min: Number(e.currentTarget.value) })}
            />
            <output class="w-7 text-ink tabular-nums">{formatScore(search().min)}</output>
          </label>
          <button
            type="button"
            class={TOGGLE}
            aria-pressed={search().hideRead}
            onClick={() => update({ hideRead: !search().hideRead })}
          >
            Hide read
          </button>
          <Show when={search().blogs.length}>
            <button type="button" class={TOGGLE} onClick={() => update({ blogs: [] })}>
              All blogs
            </button>
          </Show>
          <Show when={posts().length}>
            <p class="text-muted tabular-nums">
              {rows().length} of {posts().length} posts
            </p>
          </Show>
        </section>
      </header>

      <main class="pt-14 lg:pt-[90px]">
        <h2 ref={listHeading} class="sr-only">
          Reading list
        </h2>

        <Show
          when={rows().length}
          fallback={
            <p class="border-t border-line py-4 text-muted">
              {posts().length ? 'Nothing matches these filters' : 'No posts yet'}
            </p>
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
            <div class="swap grid grid-cols-1 gap-x-6 gap-y-9 md:grid-cols-2 lg:grid-cols-4">
              <For each={[...groups()]}>
                {([company, group]) => (
                  <section aria-label={company}>
                    <h3 class="flex justify-between pb-2 text-[13px] font-medium text-muted">
                      <span>{company}</span>
                      <span class="tabular-nums">{group.length}</span>
                    </h3>
                    <ol class="border-b border-line">
                      <For each={group.slice(0, LIST_CONFIG.perBlog)}>{(post) => <IndexRow post={post} />}</For>
                    </ol>
                    <Show when={group.length > LIST_CONFIG.perBlog}>
                      <button
                        type="button"
                        class="cursor-pointer pt-1.5 text-[13px] text-muted hover:text-ink"
                        onClick={() => update({ blogs: [company], sort: 'score' }).then(scrollToList)}
                      >
                        See all {group.length}
                      </button>
                    </Show>
                  </section>
                )}
              </For>
            </div>
          </Show>
        </Show>

        <div
          ref={sentinel}
          hidden={search().sort === 'blog' || shown().length >= rows().length}
          class="flex justify-between py-4 text-[13px] text-muted"
        >
          <span>
            Showing {shown().length} of {rows().length}
          </span>
          <button type="button" class="cursor-pointer hover:text-ink" onClick={loadMore}>
            Load more
          </button>
        </div>

        <SiteFooter />
      </main>
    </div>
  )
}

/** One line in the by-blog view: score, title, year. */
function IndexRow(props: { post: PostSummary }) {
  return (
    <li class="border-t border-line">
      <Link
        to="/posts/$postId"
        params={{ postId: props.post.id }}
        class="grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-baseline gap-2.5 py-[7px] hover:text-signal"
        classList={{ 'text-muted': !!readMarks()[props.post.id] }}
      >
        <span class="font-semibold tabular-nums" classList={{ 'text-signal': props.post.verdict === 'Must read' }}>
          {formatScore(props.post.score)}
        </span>
        <span>{props.post.title}</span>
        <time datetime={props.post.published} class="text-[13px] text-muted tabular-nums">
          {formatYear(props.post.published)}
        </time>
      </Link>
    </li>
  )
}

function PostRow(props: { post: PostSummary }) {
  const [summaryOpen, setSummaryOpen] = createSignal(false)
  const isRead = () => !!readMarks()[props.post.id]
  const action = 'cursor-pointer text-muted underline decoration-line underline-offset-4 hover:text-ink'

  return (
    <li
      data-verdict={props.post.verdict}
      data-read={isRead() || undefined}
      class="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-6 border-t border-line py-4 lg:grid-cols-4"
    >
      <p class="font-semibold tabular-nums">
        <span classList={{ 'text-signal': props.post.verdict === 'Must read' }}>{formatScore(props.post.score)}</span>
        <span class="sr-only">{props.post.verdict}</span>
      </p>
      <div class="lg:col-span-2">
        <h3 class="text-[19px] leading-[1.2] font-semibold tracking-[-0.01em]">
          <Link
            to="/posts/$postId"
            params={{ postId: props.post.id }}
            class="hover:text-signal"
            classList={{ 'text-muted': isRead() }}
          >
            {props.post.title}
          </Link>
        </h3>
        <Show when={props.post.why}>
          <p class="mt-1.5 max-w-[62ch] text-muted">{props.post.why}</p>
        </Show>
        <Show when={props.post.topics.length}>
          <ul class="mt-2 flex flex-wrap gap-x-1.5 text-[13px] text-muted">
            <For each={props.post.topics}>{(topic) => <li class="not-last:after:content-[',']">{topic}</li>}</For>
          </ul>
        </Show>
        <div class="mt-2.5 flex gap-4 text-[13px]">
          <Show when={props.post.summary.length}>
            <button
              type="button"
              class={action}
              aria-expanded={summaryOpen()}
              onClick={() => setSummaryOpen((open) => !open)}
            >
              {summaryOpen() ? 'Hide summary' : 'Summarize'}
            </button>
          </Show>
          <button type="button" class={action} aria-pressed={isRead()} onClick={() => toggleRead(props.post.id)}>
            {isRead() ? 'Read' : 'Mark as read'}
          </button>
        </div>
        <Show when={summaryOpen()}>
          <ul class="enter mt-3 max-w-[66ch] border-b border-line">
            <For each={props.post.summary}>{(sentence) => <li class="border-t border-line py-2">{sentence}</li>}</For>
          </ul>
        </Show>
      </div>
      <p class="col-start-2 mt-2 text-[13px] text-muted tabular-nums lg:col-start-auto lg:mt-0 lg:text-right">
        <span class="text-ink">{props.post.company}</span>
        <br />
        <time datetime={props.post.published}>{formatDate(props.post.published)}</time>
        <Show when={props.post.minutes}>
          <br />
          {props.post.minutes} min
        </Show>
        <Show when={props.post.level}>
          <br />
          {props.post.level}
        </Show>
      </p>
    </li>
  )
}
