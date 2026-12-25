import { useEffect, useMemo, useState } from 'react'
import {
  Area, AreaChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { api } from '../api.js'
import LivingCut from '../components/LivingCut.jsx'
import { useToast } from '../components/Toasts.jsx'
import { Empty, Icon, QUALITY_LABEL, QualityBadge, SkelBlock, SkelCards } from '../components/ui.jsx'

const COLORS = ['#1f7a4d', '#e07a2f', '#1a8a9a', '#8b5a2b', '#c4a35a', '#3d6b4f', '#d4543c', '#6a8f3a']

function pivot(rows, xKey) {          // [{treatment, x, mean}] -> [{x, T1: mean, T2: mean}]
  const map = new Map()
  rows.forEach(r => {
    const row = map.get(r[xKey]) || { [xKey]: r[xKey] }
    row[r.treatment] = r.mean
    map.set(r[xKey], row)
  })
  return [...map.values()]
}

// Recharts tooltip styled with the design tokens.
function ChartTip({ active, payload, label, unit }) {
  if (!active || !payload?.length) return null
  return (
    <div style={{
      background: 'var(--card)', border: '1px solid var(--line-strong)', borderRadius: 12,
      padding: '10px 12px', boxShadow: 'var(--shadow-soft)', fontSize: 13, minWidth: 130,
    }}>
      <b style={{ display: 'block', marginBottom: 6, color: 'var(--ink)' }}>
        {label !== undefined && label !== '' ? `${label}` : ''}
      </b>
      {payload.map(p => (
        <div key={p.dataKey} style={{ display: 'flex', justifyContent: 'space-between', gap: 14, color: 'var(--ink-2)' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 8, height: 8, borderRadius: 99, background: p.color || p.stroke }} />
            {p.dataKey}
          </span>
          <b>{p.value}{unit}</b>
        </div>
      ))}
    </div>
  )
}

export default function Dashboard({ user }) {
  const [summary, setSummary] = useState(null)
  const [variables, setVariables] = useState([])
  const [plots, setPlots] = useState([])
  const [moments, setMoments] = useState([])
  const [f, setF] = useState({ variable: '', plot_id: '', moment: '', date_from: '', date_to: '', depth_cm: '' })
  const [profile, setProfile] = useState(null)   // null = loading, [] = empty
  const [series, setSeries] = useState(null)
  const [table, setTable] = useState(null)
  const [offset, setOffset] = useState(0)
  const [booting, setBooting] = useState(true)
  const toast = useToast()

  const set = (k, v) => { setF(p => ({ ...p, [k]: v })); setOffset(0) }
  const resetFilters = () => {
    setF(p => ({ variable: p.variable, plot_id: '', moment: '', date_from: '', date_to: '', depth_cm: '' }))
    setOffset(0)
  }

  useEffect(() => {
    Promise.all([api.get('/api/stats/summary'), api.get('/api/variables'), api.get('/api/plots'), api.get('/api/stats/moments')])
      .then(([s, v, p, m]) => {
        setSummary(s); setVariables(v); setPlots(p); setMoments(m)
        if (v.length) setF(prev => ({ ...prev, variable: v[0].code }))
      }).catch(e => toast({ kind: 'error', title: 'Chargement impossible', text: e.message }))
      .finally(() => setBooting(false))
  }, [])

  useEffect(() => {
    if (!f.variable) return
    setProfile(null); setSeries(null)
    const common = { variable: f.variable, plot_id: f.plot_id, moment: f.moment, date_from: f.date_from, date_to: f.date_to }
    Promise.all([
      api.get('/api/stats/depth-profile', common),
      api.get('/api/stats/timeseries', { ...common, depth_cm: f.depth_cm }),
    ]).then(([p, s]) => { setProfile(p); setSeries(s) })
      .catch(e => toast({ kind: 'error', title: 'Statistiques indisponibles', text: e.message }))
  }, [f.variable, f.plot_id, f.moment, f.date_from, f.date_to, f.depth_cm])

  useEffect(() => {
    if (!f.variable) return
    setTable(null)
    api.get('/api/measurements', {
      variable: f.variable, plot_id: f.plot_id, date_from: f.date_from, date_to: f.date_to,
      depth_cm: f.depth_cm, limit: 15, offset,
    }).then(setTable).catch(e => toast({ kind: 'error', title: 'Mesures indisponibles', text: e.message }))
  }, [f.variable, f.plot_id, f.moment, f.date_from, f.date_to, f.depth_cm, offset])

  const variable = variables.find(v => v.code === f.variable)
  const treatments = useMemo(() => [...new Set((profile || []).map(r => r.treatment))], [profile])
  const seriesTreatments = useMemo(() => [...new Set((series || []).map(r => r.treatment))], [series])
  const depths = useMemo(() => [...new Set((profile || []).map(r => r.depth_cm))].sort((a, b) => a - b), [profile])
  const unit = variable?.unit || ''

  const activeChips = []
  const plot = plots.find(p => String(p.id) === String(f.plot_id))
  if (plot) activeChips.push({ key: 'plot_id', label: `Parcelle ${plot.code}` })
  if (f.moment) activeChips.push({ key: 'moment', label: `Moment ${f.moment}` })
  if (f.depth_cm) activeChips.push({ key: 'depth_cm', label: `Profondeur ${f.depth_cm} cm` })
  if (f.date_from) activeChips.push({ key: 'date_from', label: `Du ${f.date_from}` })
  if (f.date_to) activeChips.push({ key: 'date_to', label: `Au ${f.date_to}` })

  const changeQuality = async (id, quality) => {
    try {
      await api.send('PATCH', `/api/measurements/${id}`, { quality })
      setTable(t => t.map(r => r.id === id ? { ...r, quality } : r))
      toast({ kind: 'ok', title: 'Qualité mise à jour', text: `Mesure #${id} → ${QUALITY_LABEL[quality]}` })
    } catch (e) {
      toast({ kind: 'error', title: 'Modification refusée', text: e.message })
    }
  }

  const exportCsv = () => {
    api.download('/api/measurements/export.csv', {
      variable: f.variable, plot_id: f.plot_id, date_from: f.date_from, date_to: f.date_to, depth_cm: f.depth_cm,
    }, 'mesures.csv').catch(e => toast({ kind: 'error', title: 'Export impossible', text: e.message }))
  }

  const range = summary?.first ? `${summary.first.slice(0, 10)} → ${summary.last.slice(0, 10)}` : '—'

  return (
    <>
      {summary?.has_demo_data && (
        <p className="banner"><Icon.warn width="18" height="18" />
          Données de démonstration (fictives) : à supprimer avant l’utilisation réelle.</p>
      )}

      <header className="page-head">
        <p className="kicker">Tableau de bord</p>
        <h1>La palmeraie, sous la surface.</h1>
        <p className="lede">Humidité, salinité et qualité des mesures, lues par traitement et par profondeur.</p>
      </header>

      <LivingCut />

      {booting || !summary ? <SkelCards /> : (
        <section className="cards">
          <div className="card stat tone-palm">
            <span className="stat-ico"><Icon.palm /></span>
            <b>{summary.palms}</b><span>palmiers suivis</span>
          </div>
          <div className="card stat tone-water">
            <span className="stat-ico"><Icon.water /></span>
            <b>{summary.measurements.toLocaleString('fr-FR')}</b><span>mesures d’eau et de sol</span>
          </div>
          <div className="card stat tone-fruit">
            <span className="stat-ico"><Icon.warn /></span>
            <b>{summary.by_quality.doubtful || 0}</b><span>mesures douteuses</span>
          </div>
          <div className="card stat tone-soil">
            <span className="stat-ico"><Icon.calendar /></span>
            <b>{range}</b><span>période observée</span>
          </div>
        </section>
      )}

      <section className="card">
        <h2>Filtres</h2>
        <p className="hint">Affinez les vues : les profils, la série temporelle et le tableau suivent vos choix.</p>
        <div className="filters">
          <label>Variable
            <select value={f.variable} onChange={e => set('variable', e.target.value)}>
              {variables.map(v => <option key={v.code} value={v.code}>{v.name}</option>)}
            </select></label>
          <label>Parcelle
            <select value={f.plot_id} onChange={e => set('plot_id', e.target.value)}>
              <option value="">Toutes</option>{plots.map(p => <option key={p.id} value={p.id}>{p.code}</option>)}
            </select></label>
          <label>Moment
            <select value={f.moment} onChange={e => set('moment', e.target.value)}>
              <option value="">Tous</option>{moments.map(m => <option key={m}>{m}</option>)}
            </select></label>
          <label>Profondeur (série)
            <select value={f.depth_cm} onChange={e => set('depth_cm', e.target.value)}>
              <option value="">Toutes</option>{depths.map(d => <option key={d} value={d}>{d} cm</option>)}
            </select></label>
          <label>Du<input type="date" value={f.date_from} onChange={e => set('date_from', e.target.value)} /></label>
          <label>Au<input type="date" value={f.date_to} onChange={e => set('date_to', e.target.value)} /></label>
        </div>
        {activeChips.length > 0 && (
          <div className="chips">
            <span className="chips-label">Filtres actifs :</span>
            {activeChips.map(c => (
              <span key={c.key} className="chip">
                {c.label}
                <button onClick={() => set(c.key, '')} aria-label={`Retirer ${c.label}`}>×</button>
              </span>
            ))}
            <button className="ghost clear" onClick={resetFilters}>Tout effacer</button>
          </div>
        )}
      </section>

      <section className="grid2">
        <div className="card">
          <div className="chart-head">
            <h2>Profil par profondeur</h2>
            {unit && <span className="unit-tag">{unit}</span>}
          </div>
          <p className="hint">Moyenne par traitement, mesures valides uniquement.</p>
          {profile === null ? <SkelBlock /> : profile.length === 0 ? (
            <Empty icon={<Icon.leaf width="34" height="34" />} text="Aucune donnée pour ces filtres."
              hint="Élargissez la période ou changez de parcelle." />
          ) : (
            <ResponsiveContainer width="100%" height={340}>
              <LineChart layout="vertical" data={pivot(profile, 'depth_cm')} margin={{ top: 12, left: 10, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
                <XAxis type="number" domain={['auto', 'auto']} stroke="var(--muted)" tick={{ fontSize: 12 }} />
                <YAxis type="category" dataKey="depth_cm" interval={0} tickFormatter={d => `${d} cm`} width={62}
                  stroke="var(--muted)" tick={{ fontSize: 12 }} />
                <Tooltip content={<ChartTip unit={unit ? ` ${unit}` : ''} />} />
                <Legend />
                {treatments.map((t, i) => (
                  <Line key={t} type="monotone" dataKey={t} stroke={COLORS[i % COLORS.length]}
                    strokeWidth={2.4} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                ))}
              </LineChart>
            </ResponsiveContainer>)}
        </div>
        <div className="card">
          <div className="chart-head">
            <h2>Évolution dans le temps</h2>
            {unit && <span className="unit-tag">{unit}</span>}
          </div>
          <p className="hint">
            Moyenne journalière par traitement{f.depth_cm ? ` à ${f.depth_cm} cm` : ', toutes profondeurs confondues'}.
          </p>
          {series === null ? <SkelBlock /> : series.length === 0 ? (
            <Empty icon={<Icon.spark width="34" height="34" />} text="Aucune donnée pour ces filtres."
              hint="Essayez une autre variable ou une autre profondeur." />
          ) : (
            <ResponsiveContainer width="100%" height={340}>
              <AreaChart data={pivot(series, 'date')} margin={{ top: 12, left: 0, right: 20 }}>
                <defs>
                  {seriesTreatments.map((t, i) => (
                    <linearGradient key={t} id={`g-${t}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={COLORS[i % COLORS.length]} stopOpacity={0.28} />
                      <stop offset="100%" stopColor={COLORS[i % COLORS.length]} stopOpacity={0.02} />
                    </linearGradient>
                  ))}
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
                <XAxis dataKey="date" stroke="var(--muted)" tick={{ fontSize: 12 }} />
                <YAxis domain={['auto', 'auto']} width={55} stroke="var(--muted)" tick={{ fontSize: 12 }} />
                <Tooltip content={<ChartTip unit={unit ? ` ${unit}` : ''} />} />
                <Legend />
                {seriesTreatments.map((t, i) => (
                  <Area key={t} type="monotone" dataKey={t} stroke={COLORS[i % COLORS.length]}
                    strokeWidth={2.2} fill={`url(#g-${t})`} connectNulls />
                ))}
              </AreaChart>
            </ResponsiveContainer>)}
        </div>
      </section>

      <section className="card">
        <div className="row-between">
          <h2>Dernières mesures</h2>
          <button onClick={exportCsv}><Icon.download width="16" height="16" /> Exporter en CSV</button>
        </div>
        {table === null ? <SkelBlock h={200} /> : table.length === 0 ? (
          <Empty icon={<Icon.table width="34" height="34" />} text="Aucune mesure pour ces filtres." />
        ) : (
          <>
            <div className="scroll">
              <table>
                <thead><tr><th>Date</th><th>Palmier</th><th>Traitement</th><th>Profondeur</th><th>Moment</th><th>Valeur</th><th>Qualité</th><th>Source</th></tr></thead>
                <tbody>{table.map(r => (
                  <tr key={r.id} className={r.quality !== 'valid' ? 'flag' : ''}>
                    <td>{r.measured_at.replace('T', ' ')}</td><td>{r.palm}</td><td>{r.treatment}</td>
                    <td>{r.depth_cm >= 0 ? `${r.depth_cm} cm` : '—'}</td><td>{r.moment}</td>
                    <td><b>{r.value}</b> {r.unit}</td>
                    <td>{user.role === 'admin'
                      ? <span className="badge"><select value={r.quality} onChange={e => changeQuality(r.id, e.target.value)}
                        aria-label={`Qualité de la mesure ${r.id}`}>
                        {Object.entries(QUALITY_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                      </select></span>
                      : <QualityBadge quality={r.quality}>{QUALITY_LABEL[r.quality]}</QualityBadge>}</td>
                    <td><span className="badge neutral">{r.source}</span></td>
                  </tr>))}
                </tbody>
              </table>
            </div>
            <div className="pager">
              <span style={{ color: 'var(--muted)', fontSize: 13 }}>Page {Math.floor(offset / 15) + 1}</span>
              <button className="ghost" disabled={offset === 0} onClick={() => setOffset(o => Math.max(0, o - 15))}>← Précédent</button>
              <button className="ghost" disabled={table.length < 15} onClick={() => setOffset(o => o + 15)}>Suivant →</button>
            </div>
          </>
        )}
      </section>
    </>
  )
}
