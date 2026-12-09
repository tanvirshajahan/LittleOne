import { useEffect, useState } from 'react'
import { backend, useList } from '../lib/store.js'
import { formatDateTime, formatDuration } from '../lib/dates.js'

const GOAL = 10
const KEY = 'little-one-kick-session' // keeps a running count if the app is closed

const loadSession = () => {
  try { return JSON.parse(localStorage.getItem(KEY)) } catch { return null }
}
const storeSession = (s) => {
  try {
    if (s) localStorage.setItem(KEY, JSON.stringify(s))
    else localStorage.removeItem(KEY)
  } catch { /* ignore */ }
}

export default function Kicks() {
  const sessions = useList('kicks', { order: 'startedAt', desc: true })
  const [session, setSession] = useState(loadSession) // { startedAt, taps: [ms] }
  const [now, setNow] = useState(() => Date.now())
  const [justSaved, setJustSaved] = useState(null)

  useEffect(() => {
    if (!session) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [session])

  async function finish(s) {
    const endedAt = s.taps[s.taps.length - 1] || Date.now()
    const rec = { startedAt: s.startedAt, endedAt, count: s.taps.length, durationSec: Math.round((endedAt - s.startedAt) / 1000) }
    storeSession(null)
    setSession(null)
    if (rec.count > 0) {
      await backend.add('kicks', rec)
      setJustSaved(rec)
    }
  }

  function tap() {
    if (navigator.vibrate) navigator.vibrate(30)
    const t = Date.now()
    const s = session ? { ...session, taps: [...session.taps, t] } : { startedAt: t, taps: [t] }
    setJustSaved(null)
    if (s.taps.length >= GOAL) finish(s)
    else { storeSession(s); setSession(s); setNow(t) }
  }

  function cancel() {
    if (confirm('Discard this count?')) { storeSession(null); setSession(null) }
  }

  const count = session?.taps.length || 0
  const elapsed = session ? (now - session.startedAt) / 1000 : 0
  const full = (sessions || []).filter((s) => s.count >= GOAL)
  const avg = full.length ? full.slice(0, 7).reduce((a, s) => a + s.durationSec, 0) / Math.min(7, full.length) : null

  return (
    <div className="page">
      <h2>Kick counter</h2>
      <p className="muted small">Pick a time the baby is usually active, sit or lie on your left side, and tap for every movement (kick, roll, swish). The count stops at {GOAL}.</p>

      <div className="kick-area">
        <button className="kick-btn" onClick={tap}>
          <span className="kick-count">{count}<small>/{GOAL}</small></span>
          <span>{session ? 'Tap for each movement' : 'Tap to start'}</span>
        </button>
        {session && (
          <div className="kick-meta">
            <span className="timer">{formatDuration(elapsed)}</span>
            <span className="row-actions">
              <button className="btn small" onClick={cancel}>Discard</button>
              <button className="btn small" onClick={() => finish(session)}>Stop & save</button>
            </span>
          </div>
        )}
        {justSaved && (
          <p className="notice ok">
            Saved: {justSaved.count} movements in {formatDuration(justSaved.durationSec)}.
            {avg && justSaved.count >= GOAL && justSaved.durationSec > avg * 1.5 && ' That took longer than usual. If movements feel weaker or slower, call your doctor or maternity unit.'}
          </p>
        )}
      </div>

      <div className="notice info small">
        Most babies reach 10 movements well within 2 hours. If it takes much longer than usual, or movements
        feel weaker or less often, <b>call your doctor or maternity unit straight away</b>. Don't wait until the next day.
      </div>

      <div className="heading-row">
        <h2>History</h2>
        {avg && <span className="muted small">usual: {formatDuration(avg)} to reach 10</span>}
      </div>
      {sessions === null ? <p className="muted">Loading…</p> : sessions.length === 0 ? <p className="muted">No counts yet.</p> : (
        <ul className="list">
          {sessions.slice(0, 30).map((s) => (
            <li key={s.id} className="row">
              <span className="grow">
                <span className="row-title">{s.count} movements · {formatDuration(s.durationSec)}</span>
                <span className="muted small">{formatDateTime(s.startedAt)}</span>
              </span>
              {s.count < GOAL && <span className="badge warn">stopped early</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
