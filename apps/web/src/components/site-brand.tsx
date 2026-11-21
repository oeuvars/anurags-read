import { Link } from '@tanstack/solid-router'
import { Stack } from './ui/stack'
import { Typography } from './ui/typography'

/**
 * The lockup: the ink owl beside the name, linking home. The owl is public/owl-mark.svg, also the favicon; it switches
 * to paper ink in dark mode on its own. An article passes `onClick` to go back instead, keeping the list's filters.
 */
export const SiteBrand = (props: { onClick?: (event: MouseEvent) => void }) => (
  // The router skips its own navigation when onClick calls preventDefault, so a page can send the click elsewhere.
  <Link to="/" class="w-fit" onClick={(event) => props.onClick?.(event)}>
    <Stack as="span" direction="row" align="center" gap="3">
      <img src="/owl-mark.svg" alt="" width="36" height="36" class="size-9 shrink-0" />
      <Typography as="span" variant="brand">
        Anurag’s Read
      </Typography>
    </Stack>
  </Link>
)
