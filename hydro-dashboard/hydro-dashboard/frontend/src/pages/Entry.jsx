import { useEffect, useRef, useState } from 'react'
import { api } from '../api.js'
import { useToast } from '../components/Toasts.jsx'
import { Empty, Icon } from '../components/ui.jsx'

const empty = { palm_code: '', variable_code: '', measured_at: '', depth_cm: '', moment: '', value: '' }
const fmtSize = bytes => bytes > 1e6 ? `${(bytes / 1e6).toFixed(1)} Mo` : `${Math.max(1, Math.round(bytes / 1000))} Ko`

export default function Entry() {
  const [palms, setPalms] = useState([])
  const [variables, setVariables] = useState([])
  const [form, setForm] = useState(empty)
  const [file, setFile] = useState(null)
  const [report, setReport] = useState(null)
  const [busy, setBusy] = useState(false)
  const [tab, setTab] = useState('manual')           // manual | import
  const [over, setOver] = useState(false)
  const [pending, setPending] = useState(null)       // import waiting for confirmation
  const fileRef = useRef(null)
  const toast = useToast()

  useEffect(() => {
    Promise.all([api.get('/api/palms'), api.get('/api/variables')])
      .then(([p, v]) => { setPalms(p); setVariables(v) })
      .catch(e => toast({ kind: 'error', title: 'Chargement impossible', text: e.message }))
  }, [])

  const set = (k, v) => setForm(p => ({ ...p, [k]: v }))

  const submit = async e => {
    e.preventDefault()
    try {
      const r = await api.send('POST', '/api/measurements', {
        palm_code: form.palm_code, variable_code: form.variable_code,
        measured_at: form.measured_at, depth_cm: form.depth_cm === '' ? -1 : Number(form.depth_cm),
        moment: form.moment, value: Number(form.value.replace(',', '.')),
      })
      const doubtful = r.quality === 'doubtful'
      toast({
        kind: doubtful ? 'info' : 'ok',
        title: doubtful ? 'Mesure enregistrée comme douteuse' : 'Mesure enregistrée',
        text: doubtful ? 'Valeur hors plage plausible — à vérifier sur le terrain.' : `${form.palm_code} · ${form.value}`,
      })
      setForm(f => ({ ...f, value: '' }))
    } catch (err) {
      toast({ kind: 'error', title: 'Enregistrement refusé', text: err.message })
    }
  }

  const pickFile = f => { setFile(f || null); setReport(null); setPending(null) }
  const onDrop = e => { e.preventDefault(); setOver(false); pickFile(e.dataTransfer.files?.[0] || null) }

  const run = async dryRun => {
    if (!file) return
    setBusy(true)
    try {
      const rep = await api.upload('/api/measurements/import', file, { dry_run: dryRun })
      setReport(rep)
      if (!dryRun) { setPending(null); toast({ kind: 'ok', title: 'Import terminé', text: `${rep.inserted} lignes enregistrées.` }) }
      else if (rep.accepted > 0) { setPending(true) }
      else { toast({ kind: 'info', title: 'Aucune ligne valide', text: 'Corrigez le fichier puis relancez la vérification.' }) }
    } catch (err) {
      toast({ kind: 'error', title: 'Import impossible', text: err.message })
      setReport(null); setPending(null)
    } finally { setBusy(false) }
  }

  const selectedVar = variables.find(v => v.code === form.variable_code)

  return (
    <>
      <header className="page-head">
        <p className="kicker">Terrain</p>
        <h1>Noter ce que le sol raconte.</h1>
        <p className="lede">Une mesure à la main, ou un carnet entier importé depuis le fichier de terrain.</p>
      </header>

      <div className="tabs" role="tablist" aria-label="Mode de saisie">
        <button className={`tab ${tab === 'manual' ? 'on' : ''}`} role="tab" aria-selected={tab === 'manual'}
          onClick={() => setTab('manual')}>
          <Icon.entry width="17" height="17" /> Saisie manuelle
        </button>
        <button className={`tab ${tab === 'import' ? 'on' : ''}`} role="tab" aria-selected={tab === 'import'}
          onClick={() => setTab('import')}>
          <Icon.upload width="17" height="17" /> Importer un fichier
        </button>
      </div>

      {tab === 'manual' && (
        <section className="grid2">
          <form className="card form" onSubmit={submit}>
            <h2>Saisir une mesure</h2>
            <label>Palmier<select value={form.palm_code} onChange={e => set('palm_code', e.target.value)} required>
              <option value="">Choisir…</option>{palms.map(p => <option key={p.id}>{p.code}</option>)}</select></label>
            <label>Variable<select value={form.variable_code} onChange={e => set('variable_code', e.target.value)} required>
              <option value="">Choisir…</option>{variables.map(v => <option key={v.id} value={v.code}>{v.name} ({v.unit})</option>)}</select></label>
            <label>Date et heure<input type="datetime-local" value={form.measured_at} onChange={e => set('measured_at', e.target.value)} required /></label>
            <label>Profondeur (cm, vide si non applicable)<input type="number" min="0" step="any" value={form.depth_cm} onChange={e => set('depth_cm', e.target.value)} /></label>
            <label>Moment (avant, 2h, 24h…)<input value={form.moment} onChange={e => set('moment', e.target.value)} /></label>
            <label>Valeur{selectedVar ? ` (${selectedVar.unit})` : ''}
              <input inputMode="decimal" placeholder={selectedVar ? `${selectedVar.min_value} – ${selectedVar.max_value}` : '0'}
                value={form.value} onChange={e => set('value', e.target.value)} required /></label>
            <button>Enregistrer la mesure</button>
          </form>

          <div className="card">
            <h2>Bon à savoir</h2>
            <p className="hint">La mesure est vérifiée contre la plage plausible de la variable
              ({selectedVar ? `${selectedVar.min_value} à ${selectedVar.max_value} ${selectedVar.unit}` : 'définie par l’administrateur'}).
              Une valeur hors plage est enregistrée mais marquée <b>douteuse</b> : elle n’apparaît pas dans les moyennes.</p>
            <ul style={{ paddingLeft: 18, display: 'grid', gap: 8, color: 'var(--ink-2)', fontSize: 14, marginTop: 0 }}>
              <li>Le palmier détermine seul la parcelle, le bloc et le traitement.</li>
              <li>Laissez la profondeur vide pour une mesure de surface ou une variable sans profondeur.</li>
              <li>Le moment (avant, 2h, 24h) sert aux comparaisons avant / après irrigation.</li>
            </ul>
          </div>
        </section>
      )}

      {tab === 'import' && (
        <section className="grid2">
          <div className="card">
            <h2>Importer un fichier</h2>
            <p className="hint">Fichier .csv ou .xlsx, une valeur par ligne. Colonnes : <code>palmier</code>, <code>date</code>,
              <code>variable</code>, <code>valeur</code>, et facultatives <code>profondeur</code>, <code>moment</code>.
              Dates en AAAA-MM-JJ ou JJ/MM/AAAA. Virgule ou point décimal acceptés.</p>

            {!file ? (
              <div className={`dropzone ${over ? 'over' : ''}`}
                role="button" tabIndex={0} aria-label="Déposer ou choisir un fichier"
                onClick={() => fileRef.current?.click()}
                onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') fileRef.current?.click() }}
                onDragOver={e => { e.preventDefault(); setOver(true) }}
                onDragLeave={() => setOver(false)}
                onDrop={onDrop}>
                <Icon.upload width="34" height="34" className="dz-ico" />
                <b>Glissez le carnet de terrain ici</b>
                <span>ou cliquez pour parcourir — .csv, .xlsx (max quelques Mo)</span>
              </div>
            ) : (
              <div className="file-pill">
                <Icon.file />
                <b title={file.name}>{file.name}</b>
                <span className="fsize">{fmtSize(file.size)}</span>
                <button className="danger-ghost" onClick={() => pickFile(null)} aria-label="Retirer le fichier">
                  <Icon.trash width="15" height="15" />
                </button>
              </div>
            )}
            <input ref={fileRef} type="file" accept=".csv,.xlsx,.xlsm" hidden
              onChange={e => pickFile(e.target.files?.[0] || null)} />

            <div className="row" style={{ marginTop: 14 }}>
              <button className="ghost" disabled={!file || busy} onClick={() => run(true)}>
                {busy ? <span className="spinner" /> : <Icon.check width="16" height="16" />} Vérifier sans importer
              </button>
              <button disabled={!file || busy || !pending} onClick={() => run(false)}>
                Importer {report?.dry_run && report.accepted ? `${report.accepted} lignes` : ''}
              </button>
            </div>
            <p className="hint" style={{ marginTop: 10 }}>
              Import en deux temps : vérification d’abord, puis import réel une fois le rapport lu.
            </p>
          </div>

          <div className="card">
            <h2>Rapport d’import</h2>
            {!report ? (
              <Empty icon={<Icon.file width="34" height="34" />} text="Aucun rapport pour l’instant."
                hint="Choisissez un fichier puis lancez « Vérifier sans importer »." />
            ) : (
              <div className="report">
                <div className="report-summary">
                  <div className="report-stat"><b>{report.total_rows}</b><span>lignes lues</span></div>
                  <div className="report-stat ok"><b>{report.accepted}</b><span>valides</span></div>
                  <div className="report-stat err"><b>{report.rejected}</b><span>rejetées</span></div>
                  {!report.dry_run && <div className="report-stat ok"><b>{report.inserted}</b><span>enregistrées</span></div>}
                </div>
                {report.errors.length > 0 && <>
                  <h3>Erreurs (lignes rejetées)</h3>
                  <ul className="errors-list">{report.errors.map((e, i) => <li key={i}>Ligne {e.line} : {e.message}</li>)}</ul>
                </>}
                {report.warnings.length > 0 && <>
                  <h3>Avertissements</h3>
                  <ul className="warn-list">{report.warnings.map((e, i) => <li key={i}>Ligne {e.line} : {e.message}</li>)}</ul>
                </>}
              </div>
            )}
          </div>
        </section>
      )}
    </>
  )
}
