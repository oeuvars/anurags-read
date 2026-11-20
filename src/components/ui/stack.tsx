import { splitProps } from 'solid-js'
import type { ComponentProps, ValidComponent } from 'solid-js'
import { Dynamic } from 'solid-js/web'
import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'
import { cn } from '../../lib/utils'

// One flex box for every row and column on the site. Uneven gaps (gap-x-3 gap-y-1.5) go in `class`.
const stackVariants = cva('flex', {
  variants: {
    direction: { col: 'flex-col', row: 'flex-row' },
    gap: {
      none: '',
      '1': 'gap-1',
      '1.5': 'gap-1.5',
      '2': 'gap-2',
      '2.5': 'gap-2.5',
      '4': 'gap-4',
      '6': 'gap-6',
    },
    align: { stretch: '', start: 'items-start', center: 'items-center', end: 'items-end', baseline: 'items-baseline' },
    justify: { start: '', center: 'justify-center', end: 'justify-end', between: 'justify-between' },
    wrap: { true: 'flex-wrap' },
  },
  defaultVariants: { direction: 'col', gap: 'none', align: 'stretch', justify: 'start' },
})

type StackProps = ComponentProps<'div'> & VariantProps<typeof stackVariants> & { as?: ValidComponent }

const Stack = (props: StackProps) => {
  const [local, others] = splitProps(props, ['as', 'direction', 'gap', 'align', 'justify', 'wrap', 'class'])
  return (
    <Dynamic
      component={local.as ?? 'div'}
      class={cn(
        stackVariants({
          direction: local.direction,
          gap: local.gap,
          align: local.align,
          justify: local.justify,
          wrap: local.wrap,
        }),
        local.class,
      )}
      {...others}
    />
  )
}

export { Stack, stackVariants }
