import { splitProps } from 'solid-js'
import type { ValidComponent } from 'solid-js'
import type { PolymorphicProps } from '@kobalte/core/polymorphic'
import { Fill, Input, Label, Root, Thumb, Track, ValueLabel } from '@kobalte/core/slider'
import type {
  SliderFillProps,
  SliderLabelProps,
  SliderRootProps,
  SliderThumbProps,
  SliderTrackProps,
  SliderValueLabelProps,
} from '@kobalte/core/slider'
import { cn } from '../../lib/utils'

type RangeProps<T extends ValidComponent = 'div'> = SliderRootProps<T> & { class?: string }

const Slider = <T extends ValidComponent = 'div'>(props: PolymorphicProps<T, RangeProps<T>>) => {
  const [local, others] = splitProps(props as RangeProps, ['class'])
  return <Root class={cn('relative flex touch-none items-center select-none', local.class)} {...others} />
}

type RangeTrackProps<T extends ValidComponent = 'div'> = SliderTrackProps<T> & { class?: string }

// A 2px rule like the page's hairlines; the 20px hit area keeps it easy to grab.
const SliderTrack = <T extends ValidComponent = 'div'>(props: PolymorphicProps<T, RangeTrackProps<T>>) => {
  const [local, others] = splitProps(props as RangeTrackProps, ['class'])
  return (
    <Track
      class={cn(
        'relative h-[2px] cursor-pointer rounded-[1px] bg-line before:absolute before:inset-x-0 before:-inset-y-[9px]',
        local.class,
      )}
      {...others}
    />
  )
}

type RangeFillProps<T extends ValidComponent = 'div'> = SliderFillProps<T> & { class?: string }

const SliderFill = <T extends ValidComponent = 'div'>(props: PolymorphicProps<T, RangeFillProps<T>>) => {
  const [local, others] = splitProps(props as RangeFillProps, ['class'])
  return <Fill class={cn('absolute h-full rounded-[1px] bg-ink', local.class)} {...others} />
}

type RangeThumbProps<T extends ValidComponent = 'span'> = SliderThumbProps<T> & { class?: string }

// Red stays reserved for must-read scores; on the slider it only appears as the focus ring.
const SliderThumb = <T extends ValidComponent = 'span'>(props: PolymorphicProps<T, RangeThumbProps<T>>) => {
  const [local, others] = splitProps(props as RangeThumbProps, ['class'])
  return (
    <Thumb
      class={cn(
        'top-[-6px] block size-3.5 rounded-full bg-ink shadow-[0_0_0_3px_var(--paper)] transition-transform duration-[160ms] ease-[var(--ease-snap)]',
        'active:scale-115 pointer-fine:hover:scale-115 motion-reduce:transition-none motion-reduce:active:scale-100 motion-reduce:hover:scale-100',
        'focus-visible:shadow-[0_0_0_3px_var(--paper),0_0_0_5px_var(--signal)] focus-visible:outline-none',
        local.class,
      )}
      {...others}
    >
      <Input />
    </Thumb>
  )
}

type RangeLabelProps<T extends ValidComponent = 'label'> = SliderLabelProps<T> & { class?: string }

const SliderLabel = <T extends ValidComponent = 'label'>(props: PolymorphicProps<T, RangeLabelProps<T>>) => {
  const [local, others] = splitProps(props as RangeLabelProps, ['class'])
  return <Label class={cn('text-muted', local.class)} {...others} />
}

type RangeValueLabelProps<T extends ValidComponent = 'div'> = SliderValueLabelProps<T> & { class?: string }

const SliderValueLabel = <T extends ValidComponent = 'div'>(props: PolymorphicProps<T, RangeValueLabelProps<T>>) => {
  const [local, others] = splitProps(props as RangeValueLabelProps, ['class'])
  return <ValueLabel class={cn('text-ink tabular-nums', local.class)} {...others} />
}

export { Slider, SliderFill, SliderLabel, SliderThumb, SliderTrack, SliderValueLabel }
