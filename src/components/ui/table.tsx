import { splitProps } from 'solid-js'
import type { Component, ComponentProps } from 'solid-js'
import { cn } from '../../lib/utils'

// Ruled tables: a hairline above every row and one under the last, no fills, no zebra stripes.
const Table: Component<ComponentProps<'table'>> = (props) => {
  const [local, others] = splitProps(props, ['class'])
  return <table class={cn('w-full border-collapse border-b border-line text-left', local.class)} {...others} />
}

const TableHeader: Component<ComponentProps<'thead'>> = (props) => {
  const [local, others] = splitProps(props, ['class'])
  return <thead class={cn(local.class)} {...others} />
}

const TableBody: Component<ComponentProps<'tbody'>> = (props) => {
  const [local, others] = splitProps(props, ['class'])
  return <tbody class={cn(local.class)} {...others} />
}

const TableRow: Component<ComponentProps<'tr'>> = (props) => {
  const [local, others] = splitProps(props, ['class'])
  return <tr class={cn('border-t border-line', local.class)} {...others} />
}

const TableHead: Component<ComponentProps<'th'>> = (props) => {
  const [local, others] = splitProps(props, ['class'])
  return <th class={cn('py-1 pr-6 text-left align-baseline font-normal text-muted', local.class)} {...others} />
}

const TableCell: Component<ComponentProps<'td'>> = (props) => {
  const [local, others] = splitProps(props, ['class'])
  return <td class={cn('py-1 align-baseline', local.class)} {...others} />
}

const TableCaption: Component<ComponentProps<'caption'>> = (props) => {
  const [local, others] = splitProps(props, ['class'])
  return <caption class={cn('pb-2 text-left text-muted', local.class)} {...others} />
}

export { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow }
