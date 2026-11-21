import { Collapsible } from '@kobalte/core/collapsible'
import { Link } from '@tanstack/solid-router'
import { For, Show, createSignal } from 'solid-js'
import { buttonVariants } from '../../components/ui/button'
import { Grid } from '../../components/ui/grid'
import { Stack } from '../../components/ui/stack'
import { Toggle } from '../../components/ui/toggle'
import { Typography } from '../../components/ui/typography'
import { formatDate, formatScore } from '../../posts/format'
import type { PostSummary } from '@anurags-read/core/types'
import { reader } from '../../reader'

/** One post in the flat views: score, title, why it's worth reading, topics, actions, and the blog's details. */
export const PostRow = (props: { post: PostSummary }) => {
  const [summaryOpen, setSummaryOpen] = createSignal(false)

  return (
    <Grid
      as="li"
      colsLg={4}
      data-verdict={props.post.verdict}
      data-read={reader.marks.isRead(props.post.id) || undefined}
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
            classList={{ 'text-muted': reader.marks.isRead(props.post.id) }}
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
            <Collapsible.Trigger class={buttonVariants({ variant: 'underline' })}>
              {summaryOpen() ? 'Hide summary' : 'Summarize'}
            </Collapsible.Trigger>
          </Show>
          <Toggle
            variant="underline"
            pressed={reader.marks.isRead(props.post.id)}
            onChange={() => reader.marks.toggle(props.post.id)}
          >
            {reader.marks.isRead(props.post.id) ? 'Read' : 'Mark as read'}
          </Toggle>
        </Stack>
        <Collapsible.Content as="ul" class="enter mt-3 max-w-[66ch] border-b border-line">
          <For each={props.post.summary}>{(sentence) => <li class="border-t border-line py-2">{sentence}</li>}</For>
        </Collapsible.Content>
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
