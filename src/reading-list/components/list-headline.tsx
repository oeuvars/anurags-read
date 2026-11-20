import { For } from 'solid-js'
import { Button } from '../../components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '../../components/ui/toggle-group'
import { Typography } from '../../components/ui/typography'
import { SOURCES } from '../../posts/constants'

/** The header sentence: the must-read count, which jumps to them, and every blog as a filter toggle. */
export const ListHeadline = (props: {
  mustReads: number
  blogs: string[]
  onMustReads: () => void
  onBlogs: (blogs: string[]) => void
  class?: string
}) => (
  <Typography as="div" variant="headline" tone="muted" class={props.class}>
    <h1 class="inline">
      <Button variant="plain" onClick={() => props.onMustReads()}>
        {props.mustReads} must-reads
      </Button>{' '}
      across {SOURCES.length} engineering blogs:
    </h1>{' '}
    <ToggleGroup
      as="span"
      multiple
      aria-label="Blogs"
      value={props.blogs}
      onChange={(blogs) => props.onBlogs(blogs)}
      class="inline"
    >
      <For each={SOURCES}>
        {(source, i) => (
          <>
            <ToggleGroupItem value={source.company}>{source.company}</ToggleGroupItem>
            {i() < SOURCES.length - 1 ? ', ' : '.'}
          </>
        )}
      </For>
    </ToggleGroup>
  </Typography>
)
