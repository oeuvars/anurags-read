import { Link } from '@tanstack/solid-router'
import { TableCell, TableRow } from '../../components/ui/table'
import { Typography } from '../../components/ui/typography'
import { formatScore, formatYear } from '../../posts/format'
import type { PostSummary } from '@anurags-read/core/types'
import { reader } from '../../reader'

/** One row in the by-blog view: score, title, year. The title's link covers the whole row. */
export const IndexRow = (props: { post: PostSummary }) => (
  <TableRow class="relative hover:text-signal" classList={{ 'text-muted': reader.marks.isRead(props.post.id) }}>
    <TableCell
      class="w-9 pr-2.5 font-semibold tabular-nums"
      classList={{ 'text-signal': props.post.verdict === 'Must read' }}
    >
      {formatScore(props.post.score)}
    </TableCell>
    <TableCell class="py-1.75 pr-2.5">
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
