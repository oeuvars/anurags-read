import { For, Show } from 'solid-js'
import { Button } from '../../components/ui/button'
import { Grid } from '../../components/ui/grid'
import { Stack } from '../../components/ui/stack'
import { Table, TableBody } from '../../components/ui/table'
import { Typography } from '../../components/ui/typography'
import { LIST_CONFIG } from '../../posts/constants'
import type { PostSummary } from '@anurags-read/core/types'
import { IndexRow } from './index-row'

/** The default view: each blog's best posts in a column, with a link to the rest. */
export const BlogIndex = (props: { groups: Map<string, PostSummary[]>; onSeeAll: (company: string) => void }) => (
  <Grid colsMd={2} colsLg={4} class="swap gap-x-6 gap-y-9">
    <For each={[...props.groups]}>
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
            <Button class="self-start pt-1.5 text-[13px]" onClick={() => props.onSeeAll(company)}>
              See all {group.length}
            </Button>
          </Show>
        </Stack>
      )}
    </For>
  </Grid>
)
