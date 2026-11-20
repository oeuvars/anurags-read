import dayjs from 'dayjs'
import { DATE_FORMATS } from './constants'

// `published` is a bare YYYY-MM-DD day. dayjs reads it as local midnight and prints it back in local time, so the
// server render and hydration show the same day whatever their time zones.
const formatDay = ({ published, format }: { published: string; format: string }) => {
  const day = dayjs(published)
  return day.isValid() ? day.format(format) : published
}

export const formatDate = (published: string) => formatDay({ published, format: DATE_FORMATS.day })

export const formatYear = (published: string) => formatDay({ published, format: DATE_FORMATS.year })

export const formatScore = (score: number) => score.toFixed(1)
