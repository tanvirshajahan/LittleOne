import { useState } from 'react'
import { useAuth } from '../auth.jsx'
import { backend, useList } from '../lib/store.js'
import { formatDate, formatTime, todayStr } from '../lib/dates.js'
import { Icon } from '../components/Icon.jsx'

export default function Checkups() {
  const { name } = useAuth()
  const today = todayStr()
  const appointments = useList('appointments', { order: 'date' })
  const questions = useList('questions')
  const [q, setQ] = useState('')
  const [showAppt, setShowAppt] = useState(false)
  const [appt, setAppt] = useState({ date: '', time: '', note: '' })
  const [openId, setOpenId] = useState(null)
  const [showAsked, setShowAsked] = useState(false)

  const upcoming = (appointments || []).filter((a) => a.date >= today)
  const open = (questions || []).filter((x) => !x.asked)
  const asked = (questions || []).filter((x) => x.asked).sort((a, b) => b.askedAt - a.askedAt)

  async function addQuestion(e) {
    e.preventDefault()
    if (!q.trim()) return
    await backend.add('questions', { text: q.trim(), by: name, asked: false, answer: '', createdAt: Date.now() })
    setQ('')
  }

  async function addAppt(e) {
    e.preventDefault()
    await backend.add('appointments', { ...appt, note: appt.note.trim(), createdAt: Date.now() })
    setAppt({ date: '', time: '', note: '' })
    setShowAppt(false)
  }

  return (
    <div className="page">
      <div className="heading-row">
        <h2>Checkups</h2>
        <button className="btn small" onClick={() => setShowAppt(!showAppt)}><Icon name="plus" size={18} /> Checkup</button>
      </div>

      {showAppt && (
        <form className="card stack" onSubmit={addAppt}>
          <div className="grid2">
            <label>Date<input type="date" value={appt.date} min={today} onChange={(e) => setAppt({ ...appt, date: e.target.value })} required /></label>
            <label>Time<input type="time" value={appt.time} onChange={(e) => setAppt({ ...appt, time: e.target.value })} /></label>
          </div>
          <label>Note<input value={appt.note} onChange={(e) => setAppt({ ...appt, note: e.target.value })} placeholder="e.g. Dr. Rahman, 20-week scan" /></label>
          <div className="row-actions"><span className="grow" />
            <button type="button" className="btn" onClick={() => setShowAppt(false)}>Cancel</button>
            <button className="btn primary">Save</button>
          </div>
        </form>
      )}

      {upcoming.length > 0 ? (
        <ul className="list">
          {upcoming.map((a) => (
            <li key={a.id} className="row">
              <span className="date-badge"><b>{formatDate(a.date, { day: 'numeric' })}</b>{formatDate(a.date, { month: 'short' })}</span>
              <span className="grow">
                <span className="row-title">{formatDate(a.date, { weekday: 'long' })}{a.time && ` · ${formatTime(a.time)}`}</span>
                {a.note && <span className="muted small">{a.note}</span>}
              </span>
              <button className="icon-btn" aria-label="Delete checkup"
                onClick={() => confirm('Delete this checkup?') && backend.remove('appointments', a.id)}><Icon name="trash" size={18} /></button>
            </li>
          ))}
        </ul>
      ) : !showAppt && <p className="muted">No upcoming checkups. Add one and you'll get a reminder the evening before to review your questions.</p>}

      <h2>Questions for the doctor</h2>
      <form className="add-row" onSubmit={addQuestion}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Write a question when it comes to mind…" />
        <button className="btn primary" aria-label="Add question"><Icon name="plus" size={18} /></button>
      </form>

      {open.length === 0 ? <p className="muted">No open questions.</p> : (
        <ul className="list">
          {open.map((x) => (
            <li key={x.id} className="row column">
              <button className="row-btn" onClick={() => setOpenId(openId === x.id ? null : x.id)}>
                <span className="row-title">{x.text}</span>
                <span className="muted small">added by {x.by}</span>
              </button>
              {openId === x.id && <AnswerForm question={x} onDone={() => setOpenId(null)} />}
            </li>
          ))}
        </ul>
      )}

      {asked.length > 0 && (
        <>
          <button className="link-btn" onClick={() => setShowAsked(!showAsked)}>
            {showAsked ? 'Hide' : 'Show'} asked questions ({asked.length})
          </button>
          {showAsked && (
            <ul className="list">
              {asked.map((x) => (
                <li key={x.id} className="row column off">
                  <span className="row-title">{x.text}</span>
                  {x.answer && <span className="answer">{x.answer}</span>}
                  <span className="row-actions">
                    <span className="muted small grow">asked {new Date(x.askedAt).toLocaleDateString()}</span>
                    <button className="link-btn small" onClick={() => backend.update('questions', x.id, { asked: false })}>Ask again</button>
                    <button className="icon-btn" aria-label="Delete question" onClick={() => backend.remove('questions', x.id)}><Icon name="trash" size={16} /></button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

function AnswerForm({ question, onDone }) {
  const [answer, setAnswer] = useState(question.answer || '')
  async function markAsked() {
    await backend.update('questions', question.id, { asked: true, answer: answer.trim(), askedAt: Date.now() })
    onDone()
  }
  return (
    <div className="stack tight answer-form">
      <textarea rows={3} value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="What did the doctor say?" />
      <div className="row-actions">
        <button className="icon-btn" aria-label="Delete question"
          onClick={() => confirm('Delete this question?') && backend.remove('questions', question.id)}><Icon name="trash" size={18} /></button>
        <span className="grow" />
        <button className="btn primary small" onClick={markAsked}><Icon name="check" size={16} /> Asked</button>
      </div>
    </div>
  )
}
