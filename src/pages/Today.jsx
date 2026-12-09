import { Link } from 'react-router-dom'
import { useAuth } from '../auth.jsx'
import { backend, useList } from '../lib/store.js'
import { formatDate, formatTime, isDueOn, nowTimeStr, pregnancyProgress, todayStr, daysBetween } from '../lib/dates.js'
import { Icon } from '../components/Icon.jsx'

export default function Today() {
  const { family, name } = useAuth()
  const today = todayStr()
  const reminders = useList('reminders', { order: 'time' })
  const checks = useList('checks', { whereEq: ['date', today], order: null })
  const appointments = useList('appointments', { order: 'date' })
  const questions = useList('questions')

  const progress = pregnancyProgress(family.dueDate)
  const due = (reminders || []).filter((r) => isDueOn(r, today))
  const doneBy = Object.fromEntries((checks || []).map((c) => [c.reminderId, c.by]))
  const now = nowTimeStr()
  const nextAppt = (appointments || []).find((a) => a.date >= today)
  const openQuestions = (questions || []).filter((q) => !q.asked).length

  function toggle(rem) {
    const id = `${today}_${rem.id}`
    if (doneBy[rem.id]) backend.remove('checks', id)
    else backend.set('checks', id, { date: today, reminderId: rem.id, by: name, at: Date.now() })
  }

  return (
    <div className="page">
      {progress ? (
        <section className="card hero">
          <div className="hero-week">Week {progress.weeks}<small> + {progress.days}d</small></div>
          <div className="muted">
            {progress.daysLeft > 0 ? `${progress.daysLeft} days to go` : progress.daysLeft === 0 ? 'Due today!' : `${-progress.daysLeft} days past the due date`}
            {' · due '}{formatDate(family.dueDate, { month: 'short', day: 'numeric', year: 'numeric' })}
          </div>
          <div className="progress"><div style={{ width: `${Math.min(100, Math.max(0, (280 - progress.daysLeft) / 2.8))}%` }} /></div>
        </section>
      ) : (
        <Link to="/settings" className="card hero link-card">Add the due date in Settings to see the week counter →</Link>
      )}

      <section>
        <h2>Today <span className="muted small">{due.filter((r) => doneBy[r.id]).length}/{due.length} done</span></h2>
        {reminders === null ? <p className="muted">Loading…</p> : due.length === 0 ? (
          <p className="muted">Nothing scheduled today. <Link to="/reminders">Add a reminder</Link></p>
        ) : (
          <ul className="list">
            {due.map((r) => {
              const done = doneBy[r.id]
              const late = !done && r.time < now
              return (
                <li key={r.id} className={`row check-row ${done ? 'done' : ''}`} onClick={() => toggle(r)}>
                  <span className={`checkbox ${done ? 'on' : ''}`}>{done && <Icon name="check" size={16} />}</span>
                  <span className="grow">
                    <span className="row-title">{r.title}</span>
                    <span className={`small ${late ? 'warn-text' : 'muted'}`}>
                      {formatTime(r.time)}{done ? ` · done by ${done}` : late ? ' · not done yet' : ''}
                    </span>
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className="grid2">
        <Link to="/checkups" className="card tile">
          <span className="tile-label">Next checkup</span>
          {nextAppt ? (
            <>
              <strong>{formatDate(nextAppt.date)}</strong>
              <span className="muted small">
                {daysBetween(today, nextAppt.date) === 0 ? 'Today' : `in ${daysBetween(today, nextAppt.date)} days`}
                {nextAppt.time && ` · ${formatTime(nextAppt.time)}`}
              </span>
            </>
          ) : <span className="muted small">Not booked yet</span>}
          <span className="small accent-text">{openQuestions} question{openQuestions === 1 ? '' : 's'} to ask</span>
        </Link>
        <div className="stack tight">
          <Link to="/kicks" className="card tile small-tile"><Icon name="foot" /> Count kicks</Link>
          <Link to="/bp" className="card tile small-tile"><Icon name="heart" /> Log BP</Link>
        </div>
      </section>
    </div>
  )
}
