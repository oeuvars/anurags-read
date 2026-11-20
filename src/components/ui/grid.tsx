import { splitProps } from 'solid-js'
import type { ComponentProps, ValidComponent } from 'solid-js'
import { Dynamic } from 'solid-js/web'
import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'
import { cn } from '../../lib/utils'

// solid-ui's Grid and Col with the class lookups as variants. Custom templates such as
// grid-cols-[4.5rem_minmax(0,1fr)] and uneven gaps go in `class`.
const gridVariants = cva('grid', {
  variants: {
    cols: { 1: 'grid-cols-1', 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-4' },
    colsMd: { 1: 'md:grid-cols-1', 2: 'md:grid-cols-2', 3: 'md:grid-cols-3', 4: 'md:grid-cols-4' },
    colsLg: { 1: 'lg:grid-cols-1', 2: 'lg:grid-cols-2', 3: 'lg:grid-cols-3', 4: 'lg:grid-cols-4' },
  },
  defaultVariants: { cols: 1 },
})

type GridProps = ComponentProps<'div'> & VariantProps<typeof gridVariants> & { as?: ValidComponent }

const Grid = (props: GridProps) => {
  const [local, others] = splitProps(props, ['as', 'cols', 'colsMd', 'colsLg', 'class'])
  return (
    <Dynamic
      component={local.as ?? 'div'}
      class={cn(gridVariants({ cols: local.cols, colsMd: local.colsMd, colsLg: local.colsLg }), local.class)}
      {...others}
    />
  )
}

const colVariants = cva('', {
  variants: {
    spanMd: { 1: 'md:col-span-1', 2: 'md:col-span-2', 3: 'md:col-span-3', 4: 'md:col-span-4' },
    spanLg: { 1: 'lg:col-span-1', 2: 'lg:col-span-2', 3: 'lg:col-span-3', 4: 'lg:col-span-4' },
  },
})

type ColProps = ComponentProps<'div'> & VariantProps<typeof colVariants> & { as?: ValidComponent }

const Col = (props: ColProps) => {
  const [local, others] = splitProps(props, ['as', 'spanMd', 'spanLg', 'class'])
  return (
    <Dynamic
      component={local.as ?? 'div'}
      class={cn(colVariants({ spanMd: local.spanMd, spanLg: local.spanLg }), local.class)}
      {...others}
    />
  )
}

export { Col, Grid, gridVariants }
