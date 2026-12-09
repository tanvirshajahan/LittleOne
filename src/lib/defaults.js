import { todayStr } from './dates.js'

// Reminders created when a new family space is set up. Everything is editable.
export const defaultReminders = () => [
  { title: 'Prenatal vitamin', time: '09:00', repeat: 'daily' },
  { title: 'Check blood pressure', time: '09:30', repeat: 'alternate' },
  { title: 'Protein ball', time: '11:00', repeat: 'daily' },
  { title: 'Drink a glass of water', time: '15:00', repeat: 'daily' },
  { title: 'Kick count', time: '20:00', repeat: 'daily' },
].map((r) => ({
  ...r,
  days: [],
  startDate: todayStr(),
  enabled: true,
  notify: 'all',
  createdAt: Date.now(),
}))

export const randomCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
}
