import { splitProps } from 'solid-js'
import type { JSX, ValidComponent } from 'solid-js'
import type { PolymorphicProps } from '@kobalte/core/polymorphic'
import { Item, Root } from '@kobalte/core/toggle-group'
import type { ToggleGroupItemProps, ToggleGroupRootProps } from '@kobalte/core/toggle-group'
import { cn } from '../../lib/utils'
import { toggleVariants } from './toggle'

type GroupProps<T extends ValidComponent = 'div'> = ToggleGroupRootProps<T> & { class?: string; children?: JSX.Element }

const ToggleGroup = <T extends ValidComponent = 'div'>(props: PolymorphicProps<T, GroupProps<T>>) => {
  const [local, others] = splitProps(props as GroupProps, ['class'])
  return <Root class={cn('flex', local.class)} {...others} />
}

type GroupItemProps<T extends ValidComponent = 'button'> = ToggleGroupItemProps<T> & { class?: string; children?: JSX.Element }

const ToggleGroupItem = <T extends ValidComponent = 'button'>(props: PolymorphicProps<T, GroupItemProps<T>>) => {
  const [local, others] = splitProps(props as GroupItemProps, ['class'])
  return <Item class={cn(toggleVariants(), local.class)} {...others} />
}

export { ToggleGroup, ToggleGroupItem }
