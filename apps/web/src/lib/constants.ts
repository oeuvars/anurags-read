/** Tailwind's lg breakpoint, for script that has to agree with an `lg:` class. */
export const BREAKPOINTS = {
  lg: '(min-width: 64rem)',
}


/** The site's own address and share card. Share tags need absolute URLs, so they build on `url`. */
export const SITE = {
  name: 'Anurag’s Read',
  url: 'https://anuragsread.anurag.gg',
  description: 'Engineering blog posts from twelve companies, scored 0 to 10, each with a breakdown of how the system works.',
  shareImage: { path: '/og.png', width: 1200, height: 630, alt: 'The ink owl with its red bookmark, beside the words Anurag’s Read' },
}
