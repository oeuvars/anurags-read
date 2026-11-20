import { mergeProps, splitProps } from 'solid-js'
import type { ValidComponent } from 'solid-js'
import type { PolymorphicProps } from '@kobalte/core/polymorphic'
import { Input, Label, Root } from '@kobalte/core/text-field'
import type { TextFieldInputProps, TextFieldLabelProps, TextFieldRootProps } from '@kobalte/core/text-field'
import { cn } from '../../lib/utils'

type FieldProps<T extends ValidComponent = 'div'> = TextFieldRootProps<T> & { class?: string }

const TextField = <T extends ValidComponent = 'div'>(props: PolymorphicProps<T, FieldProps<T>>) => {
  const [local, others] = splitProps(props as FieldProps, ['class'])
  return <Root class={cn('flex flex-col', local.class)} {...others} />
}

type FieldInputProps<T extends ValidComponent = 'input'> = TextFieldInputProps<T> & {
  class?: string
  type?: 'text' | 'search' | 'email' | 'url'
}

// A hairline field: one bottom rule that turns ink on focus, like the page's ruled lists.
const TextFieldInput = <T extends ValidComponent = 'input'>(rawProps: PolymorphicProps<T, FieldInputProps<T>>) => {
  const props = mergeProps({ type: 'text' }, rawProps as FieldInputProps)
  const [local, others] = splitProps(props, ['type', 'class'])
  return (
    <Input
      type={local.type}
      class={cn(
        'w-full border-b border-line bg-transparent py-1 placeholder:text-muted focus:border-ink focus-visible:outline-none',
        local.class,
      )}
      {...others}
    />
  )
}

type FieldLabelProps<T extends ValidComponent = 'label'> = TextFieldLabelProps<T> & { class?: string }

const TextFieldLabel = <T extends ValidComponent = 'label'>(props: PolymorphicProps<T, FieldLabelProps<T>>) => {
  const [local, others] = splitProps(props as FieldLabelProps, ['class'])
  return <Label class={cn('text-muted', local.class)} {...others} />
}

export { TextField, TextFieldInput, TextFieldLabel }
