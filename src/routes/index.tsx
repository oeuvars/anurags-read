import { Link, createFileRoute, stripSearchParams, useNavigate } from '@tanstack/solid-router'
import type { SearchSchemaInput } from '@tanstack/solid-router'
import { For, Show, createEffect, createMemo, createSignal, on, onCleanup, onMount, untrack } from 'solid-js'
import SiteFooter from '../components/SiteFooter'
import { LIST_CONFIG, LIST_DEFAULTS, MUST_READ_MIN, SOURCES } from '../posts/constants'
import { formatDate, formatScore } from '../posts/format'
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
    sort: search.sort === 'date' ? 'date' : 'score',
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

  const counts = createMemo(() =>
    posts().reduce<Record<string, number>>((acc, p) => {
      acc[p.company] = (acc[p.company] ?? 0) + 1
      return acc
    }, {}),
  )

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

  const scrollToList = () => listHeading?.scrollIntoView({ behavior: 'smooth', block: 'start' })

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
    <>
      <header>
        <h1>The engineering posts worth your time</h1>
        <button type="button" onClick={() => update({ min: MUST_READ_MIN, sort: 'score' }).then(scrollToList)}>
          Show must-reads
        </button>
        <button type="button" onClick={() => update({ sort: 'date' }).then(scrollToList)}>
          Newest first
        </button>
      </header>

      <main>
        <h2 ref={listHeading}>Reading list</h2>
        <Show when={posts().length}>
          <p>
            {rows().length} of {posts().length}
          </p>
        </Show>

        <section aria-label="Filters">
          <div role="group" aria-label="Blogs">
            <button
              type="button"
              aria-pressed={search().blogs.length === 0}
              onClick={() => update({ blogs: [] })}
            >
              All blogs <span>{posts().length}</span>
            </button>
            <For each={SOURCES}>
              {(source) => (
                <button
                  type="button"
                  aria-pressed={search().blogs.includes(source.company)}
                  onClick={() => toggleBlog(source.company)}
                >
                  {source.company} <span>{counts()[source.company] ?? 0}</span>
                </button>
              )}
            </For>
          </div>

          <input
            type="search"
            placeholder="Search titles, topics and summaries"
            aria-label="Search posts"
            value={untrack(() => search().q)}
            onInput={(e) => {
              const q = e.currentTarget.value
              clearTimeout(searchTimer)
              searchTimer = setTimeout(() => update({ q }), LIST_CONFIG.searchDebounceMs)
            }}
          />

          <label>
            Min score
            <input
              type="range"
              min="0"
              max="10"
              step="0.5"
              value={search().min}
              onInput={(e) => update({ min: Number(e.currentTarget.value) })}
            />
            <output>{formatScore(search().min)}</output>
          </label>

          <div role="group" aria-label="Sort">
            <button type="button" aria-pressed={search().sort === 'score'} onClick={() => update({ sort: 'score' })}>
              Top scored
            </button>
            <button type="button" aria-pressed={search().sort === 'date'} onClick={() => update({ sort: 'date' })}>
              Newest
            </button>
          </div>

          <button type="button" aria-pressed={search().hideRead} onClick={() => update({ hideRead: !search().hideRead })}>
            Hide read
          </button>
        </section>

        <Show
          when={rows().length}
          fallback={<p>{posts().length ? 'Nothing matches these filters' : 'No posts yet'}</p>}
        >
          <ol>
            <For each={shown()}>{(post) => <PostRow post={post} />}</For>
          </ol>
        </Show>

        <div ref={sentinel} hidden={shown().length >= rows().length}>
          <span>
            Showing {shown().length} of {rows().length}
          </span>
          <button type="button" onClick={loadMore}>
            Load more
          </button>
        </div>

        <SiteFooter />
      </main>
    </>
  )
}

function PostRow(props: { post: PostSummary }) {
  const [summaryOpen, setSummaryOpen] = createSignal(false)
  const isRead = () => !!readMarks()[props.post.id]

  return (
    <li data-verdict={props.post.verdict} data-read={isRead() || undefined}>
      <p>
        {formatScore(props.post.score)}/10 {props.post.verdict}
      </p>
      <h3>
        <Link to="/posts/$postId" params={{ postId: props.post.id }}>
          {props.post.title}
        </Link>
      </h3>
      <p>
        <span>{props.post.company}</span> <time datetime={props.post.published}>{formatDate(props.post.published)}</time>
        <Show when={props.post.minutes}> {props.post.minutes} min read</Show>
        <Show when={props.post.level}> {props.post.level}</Show>
      </p>
      <Show when={props.post.why}>
        <p>{props.post.why}</p>
      </Show>
      <Show when={props.post.topics.length}>
        <ul>
          <For each={props.post.topics}>{(topic) => <li>{topic}</li>}</For>
        </ul>
      </Show>
      <div>
        <Show when={props.post.summary.length}>
          <button type="button" aria-expanded={summaryOpen()} onClick={() => setSummaryOpen((open) => !open)}>
            {summaryOpen() ? 'Hide summary' : 'Summarize'}
          </button>
        </Show>
        <button type="button" aria-pressed={isRead()} onClick={() => toggleRead(props.post.id)}>
          {isRead() ? 'Read' : 'Mark as read'}
        </button>
      </div>
      <Show when={summaryOpen()}>
        <ul>
          <For each={props.post.summary}>{(sentence) => <li>{sentence}</li>}</For>
        </ul>
      </Show>
    </li>
  )
}
