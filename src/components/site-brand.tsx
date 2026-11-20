import { Link } from '@tanstack/solid-router'
import { Stack } from './ui/stack'
import { Typography } from './ui/typography'

/** The site name with its red dot, linking home. */
export const SiteBrand = () => (
  <Link to="/" class="w-fit">
    <Stack as="span" direction="row" align="center" gap="2.5">
      <span aria-hidden="true" class="size-5.5 shrink-0 rounded-full bg-signal" />
      <Typography as="span" variant="brand">
        Anurag’s Read
      </Typography>
    </Stack>
  </Link>
)
