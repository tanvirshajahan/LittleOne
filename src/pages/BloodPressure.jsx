import { useState } from 'react'
import { useAuth } from '../auth.jsx'
import { backend, useList } from '../lib/store.js'
import { formatDateTime } from '../lib/dates.js'
import { Icon } from '../components/Icon.jsx'

// Pregnancy thresholds commonly used by obstetric guidelines.
export function classify(sys, dia) {
  if (sys >= 160 || dia >= 110) return {
    level: 'danger', label: 'Very high',
    advice: 'Call your doctor or maternity unit now. If she has a bad headache, vision changes, pain under the ribs or sudden swelling, go to hospital.',
  }
  if (sys >= 140 || dia >= 90) return {
    level: 'warn', label: 'High',
    advice: 'Rest 15 minutes and measure again. If it is still 140/90 or higher, contact your doctor today.',
  }
  if (sys < 90 || dia < 60) return { level: 'info', label: 'Low', advice: 'Sit down and drink water. Mention it to the doctor if she feels dizzy or faint.' }
  return { level: 'ok', label: 'Normal', advice: '' }
}

export default function BloodPressure() {
  const { name } = useAuth()
  const readings = useList('bp', { order: 'at', desc: true })
  const [form, setForm] = useState({ sys: '', dia: '', pulse: '', note: '' })
  const [result, setResult] = useState(null)

  async function save(e) {
    e.preventDefault()
    const sys = Number(form.sys), dia = Number(form.dia)
    await backend.add('bp', {
      sys, dia, pulse: form.pulse ? Number(form.pulse) : null, note: form.note.trim(), by: name, at: Date.now(),
    })
    setResult({ sys, dia, ...classify(sys, dia) })
    setForm({ sys: '', dia: '', pulse: '', note: '' })
  }

  const recent = (readings || []).slice(0, 14).reverse()

  return (
    <div className="page">
      <h2>Blood pressure</h2>
      <form className="card stack" onSubmit={save}>
        <div className="bp-inputs">
          <label>Top (systolic)<input inputMode="numeric" type="number" min="50" max="260" value={form.sys}
            onChange={(e) => setForm({ ...form, sys: e.target.value })} placeholder="120" required /></label>
          <span className="slash">/</span>
          <label>Bottom (diastolic)<input inputMode="numeric" type="number" min="30" max="180" value={form.dia}
            onChange={(e) => setForm({ ...form, dia: e.target.value })} placeholder="80" required /></label>
        </div>
        <div className="grid2">
          <label>Pulse <span className="muted">(optional)</span><input inputMode="numeric" type="number" min="30" max="220" value={form.pulse}
            onChange={(e) => setForm({ ...form, pulse: e.target.value })} /></label>
          <label>Note <span className="muted">(optional)</span><input value={form.note}
            onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="e.g. headache" /></label>
        </div>
        <button className="btn primary">Save reading</button>
      </form>

      {result && (
        <div className={`notice ${result.level}`}>
          <b>{result.sys}/{result.dia}: {result.label}.</b> {result.advice || 'Nicely in range.'}
        </div>
      )}

      {recent.length >= 2 && <Chart data={recent} />}

      <h2>Readings</h2>
      {readings === null ? <p className="muted">Loading…</p> : readings.length === 0 ? <p className="muted">No readings yet.</p> : (
        <ul className="list">
          {readings.map((r) => {
            const c = classify(r.sys, r.dia)
            return (
              <li key={r.id} className="row">
                <span className="grow">
                  <span className="row-title">{r.sys}/{r.dia}{r.pulse ? <span className="muted small"> · pulse {r.pulse}</span> : null}</span>
                  <span className="muted small">{formatDateTime(r.at)}{r.note && ` · ${r.note}`}</span>
                </span>
                <span className={`badge ${c.level}`}>{c.label}</span>
                <button className="icon-btn" aria-label="Delete reading"
                  onClick={() => confirm('Delete this reading?') && backend.remove('bp', r.id)}><Icon name="trash" size={16} /></button>
              </li>
            )
          })}
        </ul>
      )}
      <p className="muted small">This log helps you spot changes and share them with the doctor. It does not replace medical advice.</p>
    </div>
  )
}

function Chart({ data }) {
  const W = 340, H = 170, P = { l: 30, r: 10, t: 10, b: 20 }
  const min = 50, max = Math.max(170, ...data.map((d) => d.sys + 10))
  const x = (i) => P.l + (i * (W - P.l - P.r)) / Math.max(1, data.length - 1)
  const y = (v) => P.t + ((max - v) * (H - P.t - P.b)) / (max - min)
  const line = (key) => data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d[key]).toFixed(1)}`).join(' ')

  return (
    <div className="card chart">
      <div className="chart-legend small">
        <span><i className="dot sys" /> Top</span><span><i className="dot dia" /> Bottom</span>
        <span className="muted">dashed = 140/90 limit</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Blood pressure trend">
        {[60, 90, 120, 140, 160].filter((v) => v < max).map((v) => (
          <g key={v}>
            <line x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} className={v === 140 || v === 90 ? 'limit' : 'gridline'} />
            <text x={P.l - 4} y={y(v) + 3} textAnchor="end" className="axis">{v}</text>
          </g>
        ))}
        <path d={line('sys')} className="series sys" />
        <path d={line('dia')} className="series dia" />
        {data.map((d, i) => (
          <g key={d.id}>
            <circle cx={x(i)} cy={y(d.sys)} r="3" className={`pt sys ${d.sys >= 140 ? 'high' : ''}`} />
            <circle cx={x(i)} cy={y(d.dia)} r="3" className={`pt dia ${d.dia >= 90 ? 'high' : ''}`} />
          </g>
        ))}
      </svg>
    </div>
  )
}
