// Fixed locale and UTC so the server render and hydration print the same date.
const DATE_FORMAT = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

export const formatDate = (published: string) => {
  const date = new Date(`${published}T00:00:00Z`)
  return Number.isNaN(date.getTime()) ? published : DATE_FORMAT.format(date)
}

export const formatScore = (score: number) => score.toFixed(1)
