import { HeadContent, Outlet, Scripts, createRootRouteWithContext } from '@tanstack/solid-router'
import { TanStackRouterDevtools } from '@tanstack/solid-router-devtools'
import { HydrationScript } from 'solid-js/web'
import { Suspense } from 'solid-js'
import { EdgeFade } from '../components/edge-fade'
import { SITE } from '../lib/constants'
import styleCss from '../styles.css?url'

export const Route = createRootRouteWithContext()({
  head: () => ({
    meta: [
      { charset: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
      { title: SITE.name },
      { name: 'description', content: SITE.description },
      // Link previews. Post pages replace the title, description, type and URL; tags match by name or property.
      { property: 'og:site_name', content: SITE.name },
      { property: 'og:type', content: 'website' },
      { property: 'og:title', content: SITE.name },
      { property: 'og:description', content: SITE.description },
      { property: 'og:url', content: SITE.url },
      { property: 'og:image', content: `${SITE.url}${SITE.shareImage.path}` },
      { property: 'og:image:width', content: String(SITE.shareImage.width) },
      { property: 'og:image:height', content: String(SITE.shareImage.height) },
      { property: 'og:image:alt', content: SITE.shareImage.alt },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
    links: [
      { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
      { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' },
      { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600&display=swap' },
      { rel: 'stylesheet', href: styleCss },
      // Files in public/, all the owl with its red bookmark: the .ico for browsers without SVG icons, the SVG
      // (dark-mode aware) for the rest.
      { rel: 'icon', href: '/favicon.ico', sizes: '48x48' },
      { rel: 'icon', type: 'image/svg+xml', href: '/owl-mark.svg' },
      { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
    ],
  }),
  shellComponent: RootComponent,
})

function RootComponent() {
  return (
    <html lang="en" class="overflow-x-clip">
      <head>
        <HydrationScript />
        <HeadContent />
      </head>
      <body class="overflow-x-clip">
        <Suspense>
          <Outlet />
          <EdgeFade />
          <TanStackRouterDevtools />
        </Suspense>
        <Scripts />
      </body>
    </html>
  )
}
