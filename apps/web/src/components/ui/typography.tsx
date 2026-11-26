import { splitProps } from 'solid-js'
import type { ComponentProps, ValidComponent } from 'solid-js'
import { Dynamic } from 'solid-js/web'
import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'
import { cn } from '../../lib/utils'

// The type scale: one face (Inter Tight), tight tracking on the large sizes, 15px body set on <body>.
const typographyVariants = cva('', {
  variants: {
    variant: {
      /** The site name in the header. */
      brand: 'text-[28px] leading-none font-semibold tracking-[-0.02em]',
      /** An article title. */
      display: 'text-[40px] leading-[1.02] font-medium tracking-[-0.035em] sm:text-[clamp(44px,6vw,76px)]',
      /**
       * The two-tone header sentence on the reading list and an article. It is a div with inline children, so the h1
       * rule in styles.css never reaches it. Pretty only moves line breaks, so word spacing stays even.
       */
      headline: 'text-[24px] leading-[1.15] font-semibold tracking-[-0.02em] text-pretty sm:text-[28px] sm:leading-[1.12]',
      /** The one-line reason a post is worth reading, under an article title. */
      lead: 'text-[22px] leading-tight font-medium tracking-[-0.01em] sm:text-[24px]',
      /** A post title in a list, a mechanism heading in a breakdown. */
      title: 'text-[19px] leading-[1.2] font-semibold tracking-[-0.01em]',
      /** Long-form breakdown text. */
      prose: 'max-w-[66ch] text-[17px] leading-[1.6]',
      body: '',
      small: 'text-sm',
      caption: 'text-[13px]',
    },
    tone: {
      inherit: '',
      ink: 'text-ink',
      muted: 'text-muted',
      signal: 'text-signal',
    },
    numeric: { true: 'tabular-nums' },
  },
  defaultVariants: { variant: 'body', tone: 'inherit' },
})

// `datetime` lets a <time> carry its machine-readable day.
type TypographyProps = ComponentProps<'p'> &
  VariantProps<typeof typographyVariants> & { as?: ValidComponent; datetime?: string }

export const Typography = (props: TypographyProps) => {
  const [local, others] = splitProps(props, ['as', 'variant', 'tone', 'numeric', 'class'])
  return (
    <Dynamic
      component={local.as ?? 'p'}
      class={cn(typographyVariants({ variant: local.variant, tone: local.tone, numeric: local.numeric }), local.class)}
      {...others}
    />
  )
}
