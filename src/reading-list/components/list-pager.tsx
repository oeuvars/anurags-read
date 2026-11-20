import { Button } from '../../components/ui/button'
import { Stack } from '../../components/ui/stack'

/** The line under a flat list. When it nears the viewport the next page loads; the button does the same by hand. */
export const ListPager = (props: {
  shown: number
  total: number
  hidden: boolean
  onLoadMore: () => void
  sentinelRef: (element: HTMLElement) => void
}) => (
  <Stack
    ref={(element) => props.sentinelRef(element)}
    direction="row"
    justify="between"
    hidden={props.hidden}
    class="py-4 text-[13px] text-muted"
  >
    <span>
      Showing {props.shown} of {props.total}
    </span>
    <Button onClick={() => props.onLoadMore()}>Load more</Button>
  </Stack>
)
