import { For, Show, untrack } from 'solid-js'
import { Button } from '../../components/ui/button'
import { Slider, SliderFill, SliderLabel, SliderThumb, SliderTrack, SliderValueLabel } from '../../components/ui/slider'
import { Stack } from '../../components/ui/stack'
import { TextField, TextFieldInput, TextFieldLabel } from '../../components/ui/text-field'
import { Toggle } from '../../components/ui/toggle'
import { ToggleGroup, ToggleGroupItem } from '../../components/ui/toggle-group'
import { Typography } from '../../components/ui/typography'
import { cn } from '../../lib/utils'
import { SORT_OPTIONS } from '../../posts/constants'
import { formatScore } from '../../posts/format'
import type { ListSearch } from '../../posts/types'

/** The filter column: search, sort, minimum score, hide read, clear blogs, and the match count. */
export const ListFilters = (props: {
  search: ListSearch
  matching: number
  total: number
  onChange: (patch: Partial<ListSearch>) => void
  onQuery: (q: string) => void
  class?: string
}) => (
  <Stack as="section" aria-label="Filters" gap="1.5" class={cn('text-sm md:items-end md:text-right', props.class)}>
    <TextField
      class="w-full md:max-w-60"
      defaultValue={untrack(() => props.search.q)}
      onChange={(q) => props.onQuery(q)}
    >
      <TextFieldLabel class="sr-only">Search posts</TextFieldLabel>
      <TextFieldInput type="search" placeholder="Search" class="md:text-right" />
    </TextField>
    <ToggleGroup
      aria-label="Sort"
      value={props.search.sort}
      // A sort is always picked: pressing the current one again keeps it.
      onChange={(sort) => {
        const option = SORT_OPTIONS.find((o) => o.sort === sort)
        if (option) props.onChange({ sort: option.sort })
      }}
      class="flex-wrap gap-x-3 gap-y-1.5 md:flex-col md:items-end"
    >
      <For each={SORT_OPTIONS}>{(option) => <ToggleGroupItem value={option.sort}>{option.label}</ToggleGroupItem>}</For>
    </ToggleGroup>
    <Slider
      minValue={0}
      maxValue={10}
      step={0.5}
      value={[props.search.min]}
      onChange={([min]) => min !== undefined && props.onChange({ min })}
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
    <Toggle pressed={props.search.hideRead} onChange={(hideRead) => props.onChange({ hideRead })}>
      Hide read
    </Toggle>
    <Show when={props.search.blogs.length}>
      <Button onClick={() => props.onChange({ blogs: [] })}>All blogs</Button>
    </Show>
    <Show when={props.total}>
      <Typography tone="muted" numeric>
        {props.matching} of {props.total} posts
      </Typography>
    </Show>
  </Stack>
)
