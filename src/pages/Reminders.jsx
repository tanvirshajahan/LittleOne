import { useState } from 'react'
import { useAuth } from '../auth.jsx'
import { backend, useList } from '../lib/store.js'
import { WEEKDAYS, formatTime, todayStr } from '../lib/dates.js'
import { Icon } from '../components/Icon.jsx'

const EMPTY = { title: '', time: '09:00', repeat: 'daily', days: [], notify: 'all', enabled: true }

function describe(r, names) {
  const when = r.repeat === 'alternate' ? 'Every other day'
    : r.repeat === 'weekly' ? (r.days?.length ? r.days.map((d) => WEEKDAYS[d]).join(', ') : 'No days picked')
    : 'Every day'
  const who = r.notify === 'all' ? '' : ` · ${names[r.notify] || 'one person'}`
  return `${formatTime(r.time)} · ${when}${who}`
}

export default function Reminders() {
  const { family } = useAuth()
  const reminders = useList('reminders', { order: 'time' })
  const [editing, setEditing] = useState(null) // null | 'new' | reminder id
  const [form, setForm] = useState(EMPTY)
  const names = family.names || {}

  function open(r) {
    setEditing(r ? r.id : 'new')
    setForm(r ? { ...EMPTY, ...r } : EMPTY)
  }

  async function save(e) {
    e.preventDefault()
    const { id: _id, ...data } = form
    const clean = { ...data, title: data.title.trim() }
    if (editing === 'new') await backend.add('reminders', { ...clean, startDate: todayStr(), createdAt: Date.now() })
    else {
      // Changing the repeat pattern restarts the "every other day" count from today.
      const old = reminders.find((r) => r.id === editing)
      if (old && old.repeat !== clean.repeat) clean.startDate = todayStr()
      await backend.update('reminders', editing, clean)
    }
    setEditing(null)
  }

  async function remove() {
    if (confirm(`Delete "${form.title}"?`)) {
      await backend.remove('reminders', editing)
      setEditing(null)
    }
  }

  const toggleDay = (d) =>
    setForm((f) => ({ ...f, days: f.days.includes(d) ? f.days.filter((x) => x !== d) : [...f.days, d].sort() }))

  if (editing) {
    return (
      <div className="page">
        <h2>{editing === 'new' ? 'New reminder' : 'Edit reminder'}</h2>
        <form className="card stack" onSubmit={save}>
          <label>What<input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g. Protein ball" required autoFocus /></label>
          <label>Time<input type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} required /></label>
          <label>Repeat
            <select value={form.repeat} onChange={(e) => setForm({ ...form, repeat: e.target.value })}>
              <option value="daily">Every day</option>
              <option value="alternate">Every other day (starting today)</option>
              <option value="weekly">On certain days</option>
            </select>
          </label>
          {form.repeat === 'weekly' && (
            <div className="chips">
              {WEEKDAYS.map((d, i) => (
                <button type="button" key={d} className={`chip ${form.days.includes(i) ? 'on' : ''}`} onClick={() => toggleDay(i)}>{d}</button>
              ))}
            </div>
          )}
          <label>Notify
            <select value={form.notify} onChange={(e) => setForm({ ...form, notify: e.target.value })}>
              <option value="all">Both of us</option>
              {Object.entries(names).map(([uid, n]) => <option key={uid} value={uid}>Only {n}</option>)}
            </select>
          </label>
          <div className="row-actions">
            {editing !== 'new' && <button type="button" className="btn danger-outline" onClick={remove}><Icon name="trash" size={18} /> Delete</button>}
            <span className="grow" />
            <button type="button" className="btn" onClick={() => setEditing(null)}>Cancel</button>
            <button className="btn primary">Save</button>
          </div>
        </form>
      </div>
    )
  }

  return (
    <div className="page">
      <div className="heading-row">
        <h2>Reminders</h2>
        <button className="btn primary small" onClick={() => open(null)}><Icon name="plus" size={18} /> Add</button>
      </div>
      {reminders === null ? <p className="muted">Loading…</p> : reminders.length === 0 ? (
        <p className="muted">No reminders yet.</p>
      ) : (
        <ul className="list">
          {reminders.map((r) => (
            <li key={r.id} className={`row ${r.enabled ? '' : 'off'}`}>
              <button className="grow row-btn" onClick={() => open(r)}>
                <span className="row-title">{r.title}</span>
                <span className="muted small">{describe(r, names)}</span>
              </button>
              <label className="switch" aria-label={`${r.title} on or off`}>
                <input type="checkbox" checked={r.enabled} onChange={(e) => backend.update('reminders', r.id, { enabled: e.target.checked })} />
                <span />
              </label>
            </li>
          ))}
        </ul>
      )}
      <p className="muted small">Notifications arrive on every phone where you turned them on in Settings. Ticking a reminder off on the Today page stops it being sent again that day.</p>
    </div>
  )
}
