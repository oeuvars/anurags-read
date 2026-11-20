import { DATE_FORMAT } from './constants'

export const formatDate = (published: string) => {
  const date = new Date(`${published}T00:00:00Z`)
  return Number.isNaN(date.getTime()) ? published : DATE_FORMAT.format(date)
}

export const formatScore = (score: number) => score.toFixed(1)
