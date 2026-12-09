import { useState } from 'react'
import { useAuth } from '../auth.jsx'
import { backend } from '../lib/store.js'

export default function FamilySetup() {
  const { user, name: defaultName } = useAuth()
  const [mode, setMode] = useState('create')
  const [name, setName] = useState(user?.name || (defaultName === 'You' ? '' : defaultName))
  const [dueDate, setDueDate] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (mode === 'create') await backend.createFamily({ uid: user.uid, name: name.trim(), dueDate })
      else await backend.joinFamily({ uid: user.uid, name: name.trim(), code })
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <div className="center-page">
      <div className="card narrow">
        <h1 className="hero-title">Set up your space</h1>
        <div className="segmented">
          <button className={mode === 'create' ? 'on' : ''} onClick={() => setMode('create')}>Start new</button>
          <button className={mode === 'join' ? 'on' : ''} onClick={() => setMode('join')}>Join partner</button>
        </div>
        <p className="muted">
          {mode === 'create'
            ? 'One of you starts the space. The other joins with the invite code shown in Settings.'
            : 'Ask your partner for the 6-letter invite code from their Settings page.'}
        </p>
        <form onSubmit={submit} className="stack">
          <label>Your name<input value={name} onChange={(e) => setName(e.target.value)} required /></label>
          {mode === 'create' ? (
            <label>Due date <span className="muted">(optional)</span>
              <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </label>
          ) : (
            <label>Invite code
              <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} required maxLength={6}
                className="code-input" autoCapitalize="characters" />
            </label>
          )}
          {error && <p className="error">{error}</p>}
          <button className="btn primary" disabled={busy}>{mode === 'create' ? 'Create our space' : 'Join'}</button>
        </form>
      </div>
    </div>
  )
}
