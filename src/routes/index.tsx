import { createFileRoute, stripSearchParams } from '@tanstack/solid-router'
import type { SearchSchemaInput } from '@tanstack/solid-router'
import { For, Show, onMount } from 'solid-js'
import { SiteBrand } from '../components/site-brand'
import { SiteFooter } from '../components/site-footer'
import { Grid } from '../components/ui/grid'
import { Stack } from '../components/ui/stack'
import { Typography } from '../components/ui/typography'
import { scrollToStart } from '../lib/scroll'
import { LIST_DEFAULTS, MUST_READ_MIN } from '../posts/constants'
import { getPosts } from '../posts/server'
import type { ListSearch } from '../posts/types'
import { reader } from '../reader'
import { readingList } from '../reading-list'
import { BlogIndex } from '../reading-list/components/blog-index'
import { ListFilters } from '../reading-list/components/list-filters'
import { ListHeadline } from '../reading-list/components/list-headline'
import { ListPager } from '../reading-list/components/list-pager'
import { PostRow } from '../reading-list/components/post-row'
import { useListRows } from '../reading-list/use-list-rows'
import { useListSearch } from '../reading-list/use-list-search'
import { usePagedRows } from '../reading-list/use-paged-rows'

export const Route = createFileRoute('/')({
  // The SearchSchemaInput input type makes every param optional on links to "/"; values are still unchecked URL input.
  validateSearch: (search: Partial<ListSearch> & SearchSchemaInput) => readingList.parseSearch(search),
  search: { middlewares: [stripSearchParams(LIST_DEFAULTS)] },
  loader: () => getPosts(),
  component: ReadingListPage,
})

function ReadingListPage() {
  const posts = Route.useLoaderData()
  const { search, update, setQuery } = useListSearch()
  const { mustReads, rows, groups } = useListRows({ posts, search })
  const { shown, loadMore, sentinelRef } = usePagedRows({ rows, search })
  let listHeading: HTMLHeadingElement | undefined

  // Jumps that change what the list shows also scroll it into view.
  const showInList = (patch: Partial<ListSearch>) => update(patch).then(() => scrollToStart(listHeading))

  onMount(() => reader.marks.load())

  return (
    <Stack class="mx-auto max-w-340 px-4 pt-5.5 sm:px-6">
      <Grid as="header" colsMd={2} colsLg={4} class="items-start gap-x-6 gap-y-5">
        <SiteBrand />
        <ListHeadline
          class="rise md:order-last md:col-span-2 lg:order-0"
          mustReads={mustReads()}
          blogs={search().blogs}
          onMustReads={() => showInList({ min: MUST_READ_MIN, sort: 'score' })}
          onBlogs={(blogs) => update({ blogs })}
        />
        <ListFilters
          class="rise [animation-delay:40ms] lg:col-start-4"
          search={search()}
          matching={rows().length}
          total={posts().length}
          onChange={update}
          onQuery={setQuery}
        />
      </Grid>

      <Stack as="main" class="rise pt-14 [animation-delay:80ms] lg:pt-22.5">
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
            <BlogIndex groups={groups()} onSeeAll={(company) => showInList({ blogs: [company], sort: 'score' })} />
          </Show>
        </Show>

        <ListPager
          sentinelRef={sentinelRef}
          hidden={search().sort === 'blog' || shown().length >= rows().length}
          shown={shown().length}
          total={rows().length}
          onLoadMore={loadMore}
        />

        <SiteFooter />
      </Stack>
    </Stack>
  )
}
