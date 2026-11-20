import { splitProps } from 'solid-js'
import type { JSX, ValidComponent } from 'solid-js'
import { Root } from '@kobalte/core/button'
import type { ButtonRootProps } from '@kobalte/core/button'
import type { PolymorphicProps } from '@kobalte/core/polymorphic'
import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'
import { cn } from '../../lib/utils'

// Swiss index buttons are text: no fill, no border. Focus rings come from the global :focus-visible rule.
const buttonVariants = cva('inline-flex cursor-pointer items-baseline gap-2 whitespace-nowrap', {
  variants: {
    variant: {
      /** Grey until hovered: filters, "See all", "Load more". */
      quiet: 'text-muted hover:text-ink',
      /** Ink, red on hover: the main action in a line of text. */
      plain: 'text-ink hover:text-signal',
      /** Underlined small action under a post. */
      underline: 'text-muted underline decoration-line underline-offset-4 hover:text-ink',
    },
  },
  defaultVariants: { variant: 'quiet' },
})

type ButtonProps<T extends ValidComponent = 'button'> = ButtonRootProps<T> &
  VariantProps<typeof buttonVariants> & { class?: string; children?: JSX.Element }

const Button = <T extends ValidComponent = 'button'>(props: PolymorphicProps<T, ButtonProps<T>>) => {
  const [local, others] = splitProps(props as ButtonProps, ['variant', 'class'])
  return <Root class={cn(buttonVariants({ variant: local.variant }), local.class)} {...others} />
}

export { Button, buttonVariants }
