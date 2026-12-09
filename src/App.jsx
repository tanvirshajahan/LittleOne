import { NavLink, Navigate, Route, Routes, Link } from 'react-router-dom'
import { useAuth } from './auth.jsx'
import { backend } from './lib/store.js'
import Login from './pages/Login.jsx'
import FamilySetup from './pages/FamilySetup.jsx'
import Today from './pages/Today.jsx'
import Reminders from './pages/Reminders.jsx'
import Checkups from './pages/Checkups.jsx'
import Kicks from './pages/Kicks.jsx'
import BloodPressure from './pages/BloodPressure.jsx'
import Settings from './pages/Settings.jsx'
import { Icon } from './components/Icon.jsx'

const TABS = [
  { to: '/', label: 'Today', icon: 'home' },
  { to: '/reminders', label: 'Reminders', icon: 'bell' },
  { to: '/checkups', label: 'Checkups', icon: 'notes' },
  { to: '/kicks', label: 'Kicks', icon: 'foot' },
  { to: '/bp', label: 'BP', icon: 'heart' },
]

export default function App() {
  const { user, family, loading } = useAuth()

  if (loading) return <div className="splash">Loading…</div>
  if (!user) return <Login />
  if (!family) return <FamilySetup />

  return (
    <div className="shell">
      <header className="topbar">
        <Link to="/" className="brand">Little One</Link>
        <Link to="/settings" className="icon-btn" aria-label="Settings"><Icon name="gear" /></Link>
      </header>
      {backend.mode === 'demo' && (
        <div className="demo-banner">Demo mode: data stays on this device. See SETUP.md to connect Firebase.</div>
      )}
      <main className="content">
        <Routes>
          <Route path="/" element={<Today />} />
          <Route path="/reminders" element={<Reminders />} />
          <Route path="/checkups" element={<Checkups />} />
          <Route path="/kicks" element={<Kicks />} />
          <Route path="/bp" element={<BloodPressure />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <nav className="tabbar">
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to} end className="tab">
            <Icon name={t.icon} />
            <span>{t.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
