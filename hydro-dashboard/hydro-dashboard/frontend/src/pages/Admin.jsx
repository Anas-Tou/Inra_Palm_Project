import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { useToast } from '../components/Toasts.jsx'
import { Icon, ROLE_LABEL } from '../components/ui.jsx'

const ROLES = [['admin', 'Administrateur'], ['saisie', 'Saisie'], ['lecture', 'Lecture seule']]

function Switch({ checked, disabled, onChange, label }) {
  return (
    <label className="switch" title={label}>
      <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
        {label}
      </span>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={onChange} />
      <span className="track" />
    </label>
  )
}

function SmallForm({ title, fields, onSubmit }) {
  const [v, setV] = useState({})
  return (
    <form className="form inline" onSubmit={async e => { e.preventDefault(); if (await onSubmit(v)) setV({}) }}>
      <h3>{title}</h3>
      {fields.map(([k, label, opts]) => (
        <label key={k}>{label}
          {opts ? <select value={v[k] || ''} onChange={e => setV({ ...v, [k]: e.target.value })}><option value="">—</option>
            {opts.map(o => <option key={o[0]} value={o[0]}>{o[1]}</option>)}</select>
            : <input value={v[k] || ''} onChange={e => setV({ ...v, [k]: e.target.value })} required={k === 'code'} />}
        </label>))}
      <button>Ajouter</button>
    </form>
  )
}

export default function Admin({ me }) {
  const [users, setUsers] = useState(null)
  const [ref, setRef] = useState(null)
  const [tab, setTab] = useState('users')       // users | referentiel
  const [nu, setNu] = useState({ username: '', full_name: '', password: '', role: 'lecture' })
  const toast = useToast()

  const load = () => Promise.all([api.get('/api/users'), api.get('/api/plots'), api.get('/api/treatments'), api.get('/api/blocks')])
    .then(([u, plots, treatments, blocks]) => { setUsers(u); setRef({ plots, treatments, blocks }) })
    .catch(e => toast({ kind: 'error', title: 'Chargement impossible', text: e.message }))
  useEffect(() => { load() }, [])

  const run = async (fn, title, text) => {
    try { await fn(); toast({ kind: 'ok', title, text }); await load(); return true }
    catch (e) { toast({ kind: 'error', title: 'Action refusée', text: e.message }); return false }
  }
  const num = s => (s === '' || s == null ? null : Number(s))
  const plotOpts = ref ? ref.plots.map(p => [p.id, p.code]) : []

  return (
    <>
      <header className="page-head">
        <p className="kicker">Administration</p>
        <h1>Tenir le référentiel vivant.</h1>
        <p className="lede">Comptes, parcelles, traitements et variables : la carte de la palmeraie.</p>
      </header>

      <div className="tabs" role="tablist" aria-label="Sections d'administration">
        <button className={`tab ${tab === 'users' ? 'on' : ''}`} role="tab" aria-selected={tab === 'users'}
          onClick={() => setTab('users')}>
          <Icon.users width="17" height="17" /> Utilisateurs
        </button>
        <button className={`tab ${tab === 'referentiel' ? 'on' : ''}`} role="tab" aria-selected={tab === 'referentiel'}
          onClick={() => setTab('referentiel')}>
          <Icon.layers width="17" height="17" /> Référentiel
        </button>
      </div>

      {tab === 'users' && (
        <section className="card">
          <h2>Comptes</h2>
          <p className="hint">Rôles : saisie = mesure + import, lecture = consultation seule. Votre propre compte est protégé.</p>
          {users === null ? <p className="hint">Chargement…</p> : (
            <div className="scroll"><table>
              <thead><tr><th>Identifiant</th><th>Nom</th><th>Rôle</th><th>Actif</th><th>Nouveau mot de passe</th></tr></thead>
              <tbody>{users.map(u => (
                <tr key={u.id} style={u.is_active ? undefined : { opacity: 0.55 }}>
                  <td><b>{u.username}</b></td><td>{u.full_name}</td>
                  <td><select value={u.role} disabled={u.id === me.id}
                    onChange={e => run(() => api.send('PATCH', `/api/users/${u.id}`, { role: e.target.value }),
                      'Rôle modifié', `${u.username} → ${ROLE_LABEL[e.target.value]}`)}>
                    {ROLES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></td>
                  <td><Switch checked={u.is_active} disabled={u.id === me.id} label={`Activer ${u.username}`}
                    onChange={e => run(() => api.send('PATCH', `/api/users/${u.id}`, { is_active: e.target.checked }),
                      'Compte mis à jour', `${u.username} ${e.target.checked ? 'activé' : 'désactivé'}`)} /></td>
                  <td><form onSubmit={e => { e.preventDefault(); const pw = e.target.pw.value
                    if (pw) run(() => api.send('PATCH', `/api/users/${u.id}`, { password: pw }), 'Mot de passe modifié', u.username).then(() => e.target.reset()) }}>
                    <span className="row" style={{ flexWrap: 'nowrap' }}>
                      <input name="pw" type="password" minLength={8} maxLength={72} placeholder="8 caractères minimum" autoComplete="new-password" />
                      <button className="ghost" style={{ flex: '0 0 auto' }}>OK</button>
                    </span></form></td>
                </tr>))}</tbody></table></div>
          )}
          <form className="form inline" onSubmit={async e => {
            e.preventDefault()
            if (await run(() => api.send('POST', '/api/users', nu), 'Utilisateur créé', nu.username))
              setNu({ username: '', full_name: '', password: '', role: 'lecture' })
          }}>
            <h3>Nouvel utilisateur</h3>
            <label>Identifiant<input value={nu.username} onChange={e => setNu({ ...nu, username: e.target.value })} minLength={3} required /></label>
            <label>Nom<input value={nu.full_name} onChange={e => setNu({ ...nu, full_name: e.target.value })} /></label>
            <label>Mot de passe<input type="password" value={nu.password} onChange={e => setNu({ ...nu, password: e.target.value })} minLength={8} maxLength={72} required autoComplete="new-password" /></label>
            <label>Rôle<select value={nu.role} onChange={e => setNu({ ...nu, role: e.target.value })}>{ROLES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
            <button>Créer</button>
          </form>
        </section>
      )}

      {tab === 'referentiel' && ref && (
        <section className="card">
          <h2>Référentiel</h2>
          <p className="hint">Parcelles : {ref.plots.map(p => p.code).join(', ') || 'aucune'} · Traitements : {ref.treatments.length} · Blocs : {ref.blocks.length}</p>
          <SmallForm title="Parcelle" fields={[['code', 'Code'], ['name', 'Nom'], ['area_ha', 'Surface (ha)']]}
            onSubmit={v => run(() => api.send('POST', '/api/plots', { code: v.code, name: v.name || '', area_ha: num(v.area_ha) }), 'Parcelle ajoutée', v.code)} />
          <SmallForm title="Traitement" fields={[['plot_id', 'Parcelle', plotOpts], ['code', 'Code'], ['name', 'Description']]}
            onSubmit={v => run(() => api.send('POST', '/api/treatments', { plot_id: num(v.plot_id), code: v.code, name: v.name || '' }), 'Traitement ajouté', v.code)} />
          <SmallForm title="Palmier (unité expérimentale)"
            fields={[['plot_id', 'Parcelle', plotOpts], ['code', 'Code'],
              ['block_id', 'Bloc', ref.blocks.map(b => [b.id, `${ref.plots.find(p => p.id === b.plot_id)?.code}/${b.code}`])],
              ['treatment_id', 'Traitement', ref.treatments.map(t => [t.id, t.code])]]}
            onSubmit={v => run(() => api.send('POST', '/api/palms', { code: v.code, plot_id: num(v.plot_id), block_id: num(v.block_id), treatment_id: num(v.treatment_id) }), 'Palmier ajouté', v.code)} />
          <SmallForm title="Variable mesurée" fields={[['code', 'Code'], ['name', 'Nom'], ['unit', 'Unité'], ['min_value', 'Min plausible'], ['max_value', 'Max plausible']]}
            onSubmit={v => run(() => api.send('POST', '/api/variables', { code: v.code, name: v.name || v.code, unit: v.unit || '', min_value: num(v.min_value), max_value: num(v.max_value) }), 'Variable ajoutée', v.code)} />
        </section>
      )}
    </>
  )
}
