// Small date helpers. Dates are stored as 'YYYY-MM-DD' strings in local time.

export const pad = (n) => String(n).padStart(2, '0')

export const toDateStr = (d = new Date()) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export const todayStr = () => toDateStr(new Date())

export const nowTimeStr = () => {
  const d = new Date()
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const toUTC = (s) => {
  const [y, m, d] = s.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

export const daysBetween = (a, b) => Math.round((toUTC(b) - toUTC(a)) / 86400000)

export const weekdayOf = (s) => new Date(toUTC(s)).getUTCDay()

// Pregnancy is counted as 280 days (40 weeks) up to the due date.
export function pregnancyProgress(dueDate) {
  if (!dueDate) return null
  const daysLeft = daysBetween(todayStr(), dueDate)
  const along = 280 - daysLeft
  return { daysLeft, weeks: Math.floor(along / 7), days: ((along % 7) + 7) % 7 }
}

/** Is a reminder scheduled on the given date? (same logic as the Cloud Function) */
export function isDueOn(rem, dateStr) {
  if (!rem.enabled) return false
  if (rem.startDate && dateStr < rem.startDate) return false
  if (rem.repeat === 'alternate') return daysBetween(rem.startDate || dateStr, dateStr) % 2 === 0
  if (rem.repeat === 'weekly') return (rem.days || []).includes(weekdayOf(dateStr))
  return true
}

export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function formatTime(t) {
  if (!t) return ''
  const [h, m] = t.split(':').map(Number)
  return `${((h + 11) % 12) + 1}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`
}

export function formatDate(s, opts = { weekday: 'short', month: 'short', day: 'numeric' }) {
  if (!s) return ''
  return new Date(toUTC(s)).toLocaleDateString(undefined, { ...opts, timeZone: 'UTC' })
}

export function formatDateTime(ms) {
  return new Date(ms).toLocaleString(undefined, {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  })
}

export function formatDuration(sec) {
  const m = Math.floor(sec / 60)
  const s = Math.round(sec % 60)
  return m ? `${m}m ${pad(s)}s` : `${s}s`
}
