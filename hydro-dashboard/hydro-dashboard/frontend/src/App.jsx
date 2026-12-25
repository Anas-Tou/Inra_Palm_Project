import { useEffect, useState } from 'react'
import { Navigate, NavLink, Route, Routes, useNavigate } from 'react-router-dom'
import { api, hasToken, setToken } from './api.js'
import PalmMark from './components/PalmMark.jsx'
import { ToastHost, useToast } from './components/Toasts.jsx'
import { Avatar, Icon, ROLE_LABEL } from './components/ui.jsx'
import Login from './pages/Login.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Entry from './pages/Entry.jsx'
import Admin from './pages/Admin.jsx'

function getTheme() {
  try {
    return document.documentElement.dataset.theme
      || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
  } catch { return 'light' }
}

function NavLinks({ onNavigate }) {
  return (
    <nav aria-label="Navigation principale">
      <NavLink to="/" end onClick={onNavigate}>
        <Icon.dash width="18" height="18" /> Tableau de bord
      </NavLink>
      <NavLink to="/saisie" onClick={onNavigate}>
        <Icon.entry width="18" height="18" /> Saisie et import
      </NavLink>
      <NavLink to="/admin" onClick={onNavigate}>
        <Icon.admin width="18" height="18" /> Administration
      </NavLink>
    </nav>
  )
}

function SideUser({ user }) {
  return (
    <>
      <div className="side-user">
        <Avatar name={user.full_name || user.username} />
        <div>
          <b>{user.full_name || user.username}</b>
          <small>{ROLE_LABEL[user.role]}</small>
        </div>
      </div>
    </>
  )
}

function Shell({ user, onLogout }) {
  const [theme, setTheme] = useState(getTheme())
  const [drawer, setDrawer] = useState(false)
  const canWrite = user.role === 'admin' || user.role === 'saisie'

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try { localStorage.setItem('palmeraie-theme', theme) } catch { /* ignore */ }
  }, [theme])

  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') setDrawer(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const ThemeBtn = () => (
    <button className="btn-side" onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')}
      title={theme === 'dark' ? 'Passer en thème clair' : 'Passer en thème sombre'}>
      {theme === 'dark' ? <Icon.sun width="16" height="16" /> : <Icon.moon width="16" height="16" />}
      {theme === 'dark' ? 'Clair' : 'Sombre'}
    </button>
  )

  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">
          <PalmMark />
          <div>
            <strong>Palmeraie</strong>
            <span>Observatoire hydrique</span>
          </div>
        </div>
        <NavLinks onNavigate={() => { }} />
        <div className="spacer" />
        <div className="side-foot">
          <SideUser user={user} />
          <div className="side-actions">
            <ThemeBtn />
            <button className="btn-side" onClick={onLogout}>
              <Icon.logout width="16" height="16" /> Quitter
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile topbar */}
      <div className="topbar">
        <button className="burger" onClick={() => setDrawer(true)} aria-label="Ouvrir le menu">
          <Icon.menu />
        </button>
        <div className="brand">
          <PalmMark />
          <strong>Palmeraie</strong>
        </div>
        <button className="burger" onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')} aria-label="Changer de thème">
          {theme === 'dark' ? <Icon.sun /> : <Icon.moon />}
        </button>
      </div>

      {/* Mobile drawer */}
      <div className={`drawer-wrap ${drawer ? 'open' : ''}`}>
        <button className="drawer-veil" aria-label="Fermer le menu" onClick={() => setDrawer(false)} />
        <div className="drawer">
          <div className="brand">
            <PalmMark />
            <div>
              <strong>Palmeraie</strong>
              <span>Observatoire hydrique</span>
            </div>
          </div>
          <NavLinks onNavigate={() => setDrawer(false)} />
          <div className="side-foot">
            <SideUser user={user} />
            <div className="side-actions">
              <ThemeBtn />
              <button className="btn-side" onClick={onLogout}>
                <Icon.logout width="16" height="16" /> Quitter
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="content">
        <Routes>
          <Route path="/" element={<Dashboard user={user} />} />
          <Route path="/saisie" element={canWrite ? <Entry /> : <Navigate to="/" replace />} />
          <Route path="/admin" element={user.role === 'admin' ? <Admin me={user} /> : <Navigate to="/" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </div>
  )
}

function AppInner() {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(!hasToken())
  const nav = useNavigate()
  const toast = useToast()

  useEffect(() => {
    if (!hasToken()) return
    api.get('/api/auth/me').then(setUser).catch(() => setToken(null)).finally(() => setReady(true))
  }, [])

  const logout = () => { setToken(null); setUser(null); nav('/login') }

  if (!ready) {
    return (
      <div className="center boot">
        <PalmMark />
        <p>La palmeraie s’ouvre…</p>
      </div>
    )
  }
  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<Login onLogin={u => { setUser(u); toast({ kind: 'ok', title: `Bienvenue, ${(u.full_name || u.username).split(' ')[0]}` }) ; nav('/') }} />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    )
  }
  return <Shell user={user} onLogout={logout} />
}

export default function App() {
  return (
    <ToastHost>
      <AppInner />
    </ToastHost>
  )
}
