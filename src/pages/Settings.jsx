import { useState } from 'react'
import { useAuth } from '../auth.jsx'
import { backend } from '../lib/store.js'
import { enablePush, isIOS, isStandalone, pushStatus } from '../lib/push.js'

export default function Settings() {
  const { user, family, name } = useAuth()
  const [dueDate, setDueDate] = useState(family.dueDate || '')
  const [status, setStatus] = useState(pushStatus)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const partners = Object.entries(family.names || {}).filter(([uid]) => uid !== user.uid)

  async function turnOnPush() {
    setBusy(true)
    setMsg('')
    try {
      await enablePush(user.uid)
      setMsg(backend.mode === 'demo' ? 'Test notification sent.' : 'Reminders are on for this phone.')
    } catch (e) {
      setMsg(e.message)
    } finally {
      setStatus(pushStatus())
      setBusy(false)
    }
  }

  async function leave() {
    const alone = partners.length === 0
    const warning = alone
      ? 'Leave this space? Nobody else is in it, so its records will no longer be visible to anyone. You can then join your partner with their invite code.'
      : `Leave the space you share with ${partners.map(([, n]) => n).join(', ')}? Your records stay with them. You can then start a new space or join another with an invite code.`
    if (!confirm(warning)) return
    setBusy(true)
    try {
      await backend.leaveFamily({ uid: user.uid })
    } catch (e) {
      setMsg(e.message)
      setBusy(false)
    }
  }

  async function share() {
    const text = `Join me on Little One with invite code ${family.inviteCode}: ${location.origin}`
    try {
      if (navigator.share) await navigator.share({ text })
      else { await navigator.clipboard.writeText(text); setMsg('Invite copied.') }
    } catch { /* share sheet closed */ }
  }

  return (
    <div className="page">
      <h2>Settings</h2>

      <section className="card stack">
        <h3>Notifications on this phone</h3>
        {status === 'needs-install' ? (
          <p className="small">On iPhone, reminders only work from the Home Screen app: tap <b>Share</b> → <b>Add to Home Screen</b>, then open Little One from there and come back here.</p>
        ) : status === 'denied' ? (
          <p className="small">Notifications are blocked. Turn them on in the phone's Settings → Notifications → Little One.</p>
        ) : status === 'unsupported' ? (
          <p className="small">This browser can't show notifications.</p>
        ) : (
          <>
            <p className="small muted">{status === 'granted' ? 'Allowed. Tap again if reminders stop arriving.' : 'Tap once on each phone that should get reminders.'}</p>
            <button className="btn primary" onClick={turnOnPush} disabled={busy}>
              {status === 'granted' ? 'Re-register this phone' : 'Enable reminders'}
            </button>
          </>
        )}
        {isIOS() && !isStandalone() && status !== 'needs-install' && (
          <p className="small muted">Tip: add to the Home Screen for the best experience.</p>
        )}
        {msg && <p className="small accent-text">{msg}</p>}
      </section>

      <section className="card stack">
        <h3>Pregnancy</h3>
        <label>Due date
          <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)}
            onBlur={() => dueDate !== family.dueDate && backend.updateFamily({ dueDate })} />
        </label>
      </section>

      <section className="card stack">
        <h3>Your partner</h3>
        {partners.length ? (
          <p className="small">Shared with {partners.map(([, n]) => n).join(', ')}.</p>
        ) : (
          <p className="small">Your partner signs up, picks <b>Join partner</b>, and enters this code:</p>
        )}
        <div className="invite">
          <span className="code">{family.inviteCode}</span>
          <button className="btn small" onClick={share}>Share</button>
        </div>
        <p className="small muted">Joined the wrong space, or both of you started one? Leave this one, then pick <b>Join partner</b> and enter your partner's code.</p>
        <button className="btn" onClick={leave} disabled={busy}>Leave this space</button>
      </section>

      <section className="card stack">
        <h3>Account</h3>
        <p className="small muted">Signed in as {name}{backend.mode === 'firebase' ? ` (${user.email})` : ' (demo)'}</p>
        <button className="btn" onClick={() => backend.signOut()}>{backend.mode === 'demo' ? 'Reset demo' : 'Sign out'}</button>
      </section>
    </div>
  )
}
