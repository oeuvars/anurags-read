import { splitProps } from 'solid-js'
import type { JSX, ValidComponent } from 'solid-js'
import type { PolymorphicProps } from '@kobalte/core/polymorphic'
import { Root } from '@kobalte/core/toggle-button'
import type { ToggleButtonRootProps } from '@kobalte/core/toggle-button'
import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'
import { cn } from '../../lib/utils'

// A pressed toggle turns ink; Kobalte sets data-pressed and aria-pressed.
const toggleVariants = cva('cursor-pointer whitespace-nowrap', {
  variants: {
    variant: {
      quiet: 'text-muted hover:text-ink data-[pressed]:text-ink',
      underline: 'text-muted underline decoration-line underline-offset-4 hover:text-ink',
    },
  },
  defaultVariants: { variant: 'quiet' },
})

type ToggleProps<T extends ValidComponent = 'button'> = ToggleButtonRootProps<T> &
  VariantProps<typeof toggleVariants> & { class?: string; children?: JSX.Element }

const Toggle = <T extends ValidComponent = 'button'>(props: PolymorphicProps<T, ToggleProps<T>>) => {
  const [local, others] = splitProps(props as ToggleProps, ['variant', 'class'])
  return <Root class={cn(toggleVariants({ variant: local.variant }), local.class)} {...others} />
}

export { Toggle, toggleVariants }
