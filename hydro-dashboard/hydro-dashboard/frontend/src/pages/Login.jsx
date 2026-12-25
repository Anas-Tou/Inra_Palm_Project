import { useState } from 'react'
import { api, setToken } from '../api.js'
import PalmMark from '../components/PalmMark.jsx'
import { Icon } from '../components/ui.jsx'

const NOTES = [
  { title: 'Sous les palmes', text: 'Chaque palmier est une unité : parcelle, bloc, traitement.' },
  { title: 'Dans le sol', text: 'Humidité et salinité se lisent profondeur par profondeur.' },
  { title: 'Au fil des saisons', text: 'Les séries gardent la mémoire de l’eau, avant et après irrigation.' },
]

export default function Login({ onLogin }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState(0)
  const [showPw, setShowPw] = useState(false)

  const submit = async e => {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      const r = await api.login(username, password)
      setToken(r.access_token)
      onLogin(r.user)
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  return (
    <div className="login-page">
      <section className="login-story">
        <div>
          <PalmMark />
          <p className="eyebrow">Palmeraie · eau et sol</p>
          <h1>Lire l’eau sous les palmes.</h1>
          <p>
            Un observatoire pour la palmeraie : mesures de terrain, profils de sol
            et qualité des données, palmier par palmier.
          </p>
        </div>
        <svg className="grove-art" viewBox="0 0 420 280" aria-hidden="true">
          <g className="frond">
            <path d="M210 210c-6-70-70-120-160-128 54 16 100 56 128 112 8 16 20 18 32 16Z" />
            <path d="M214 208c10-76 78-124 176-118-62 20-112 62-140 124-8 16-22 14-36-6Z" />
          </g>
          <g className="frond frond-b">
            <path d="M208 206c-48-36-112-46-186-28 58 6 112 28 150 70 12 12 24 4 36-42Z" />
            <path d="M216 204c52-32 124-38 198-12-68 8-128 28-168 74-12 14-22 6-30-62Z" />
            <path d="M210 200c2-58 8-112 22-156-12 48-18 100-22 156Z" />
          </g>
          <path className="grove-trunk" d="M208 208c2 28 4 52 3 72" />
          <g className="grove-fruit">
            <circle cx="236" cy="214" r="9" />
            <circle cx="250" cy="226" r="7" />
            <circle cx="228" cy="228" r="6" />
          </g>
        </svg>
        <ul className="login-highlights">
          {NOTES.map((item, i) => (
            <li key={item.title} className={note === i ? 'on' : ''} onMouseEnter={() => setNote(i)}>
              <b>{item.title}</b>
              <span>{item.text}</span>
            </li>
          ))}
        </ul>
      </section>

      <form className="card login" onSubmit={submit}>
        <div className="login-heading">
          <PalmMark />
          <div>
            <h2>Connexion</h2>
            <p>Accès à l’observatoire de la palmeraie</p>
          </div>
        </div>
        <label>Identifiant
          <input value={username} onChange={e => setUsername(e.target.value)} autoComplete="username" required autoFocus /></label>
        <label>Mot de passe
          <span className="field-wrap">
            <input type={showPw ? 'text' : 'password'} value={password}
              onChange={e => setPassword(e.target.value)} autoComplete="current-password" required />
            <button type="button" className="eye" onClick={() => setShowPw(s => !s)}
              aria-label={showPw ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>
              {showPw ? <Icon.eyeOff width="18" height="18" /> : <Icon.eye width="18" height="18" />}
            </button>
          </span></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button disabled={busy}>
          {busy ? <><span className="spinner" /> Connexion…</> : 'Entrer dans la palmeraie'}
        </button>
        <p className="hint-row">Session sécurisée · accès selon votre rôle</p>
      </form>
    </div>
  )
}
