import { clsx } from 'clsx'
import type { ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** Joins class names and lets a later Tailwind class override an earlier one that sets the same property. */
export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs))
