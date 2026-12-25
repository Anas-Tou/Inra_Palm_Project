// Mock backend for local preview of the redesigned Palmeraie UI.
// Implements every endpoint the frontend calls, with realistic demo data.
// Run with: node mock/server.js  (serves http://localhost:5199)
import http from 'node:http'
import { randomBytes } from 'node:crypto'

const PORT = 5199
const now = Date.now()
const DAY = 86400000

// ---------- Reference data ----------
const plots = [
  { id: 1, code: 'P1', name: 'Oued rive nord', area_ha: 12.5 },
  { id: 2, code: 'P2', name: 'Sebkha bord est', area_ha: 8.2 },
  { id: 3, code: 'P3', name: 'Khatt plateau', area_ha: 15.0 },
]
const treatments = [
  { id: 1, plot_id: 1, code: 'T1', name: 'Irrigation 100% ETc' },
  { id: 2, plot_id: 1, code: 'T2', name: 'Irrigation 70% ETc' },
  { id: 3, plot_id: 1, code: 'T3', name: 'Irrigation 130% ETc' },
  { id: 4, plot_id: 2, code: 'TA', name: 'Témoin non irrigué' },
  { id: 5, plot_id: 2, code: 'TB', name: 'Apport localisé' },
  { id: 6, plot_id: 3, code: 'TS', name: 'Salinité suivie' },
]
const blocks = [
  { id: 1, plot_id: 1, code: 'B1' }, { id: 2, plot_id: 1, code: 'B2' },
  { id: 3, plot_id: 2, code: 'B1' }, { id: 4, plot_id: 3, code: 'B1' },
]
const variables = [
  { id: 1, code: 'hum_sol', name: 'Humidité du sol', unit: '%', min_value: 0, max_value: 60 },
  { id: 2, code: 'sal_sol', name: 'Salinité du sol (CE)', unit: 'dS/m', min_value: 0, max_value: 15 },
  { id: 3, code: 'temp_sol', name: 'Température du sol', unit: '°C', min_value: 0, max_value: 50 },
]
const users = [
  { id: 1, username: 'admin', full_name: 'Amina Belkacem', role: 'admin', is_active: true },
  { id: 2, username: 'saisie', full_name: 'Youssef Haddad', role: 'saisie', is_active: true },
  { id: 3, username: 'lecteur', full_name: 'Leïla Mansouri', role: 'lecture', is_active: true },
  { id: 4, username: 'stage', full_name: 'Karim Ould', role: 'lecture', is_active: false },
]
const tokens = new Map() // token -> user
const palms = []
let palmId = 1
plots.forEach(p => {
  treatments.filter(t => t.plot_id === p.id).forEach((t, ti) => {
    for (let i = 1; i <= 4; i++) {
      palms.push({ id: palmId++, code: `${p.code}-${t.code}-${String(i).padStart(2, '0')}`, plot_id: p.id, block_id: blocks.find(b => b.plot_id === p.id).id, treatment_id: t.id })
    }
  })
})

// ---------- Measurements ----------
// Deterministic pseudo-random so the data looks real but is stable across restarts.
let seed = 42
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648 }
const depths = [10, 20, 30, 40, 60]
const moments = ['avant', '2h', '24h']
const measurements = []
let mid = 1
const START = now - 90 * DAY
for (let d = 0; d < 90; d += 3) {
  const date = new Date(START + d * DAY)
  const iso = date.toISOString().slice(0, 10)
  for (const v of variables) {
    palms.forEach((palm, pi) => {
      const treat = treatments.find(t => t.id === palm.treatment_id)
      depths.forEach((depth, di) => {
        if (v.code === 'temp_sol' && depth !== 10) return
        moments.forEach(moment => {
          const base = v.code === 'hum_sol' ? 32 - depth * 0.22 : v.code === 'sal_sol' ? 3.2 + depth * 0.05 : 24 - depth * 0.2
          const irrigation = treat.code.startsWith('T3') ? 6 : treat.code.startsWith('T2') ? -3 : 0
          const wave = Math.sin((d / 15) + pi / 3 + di) * (v.code === 'temp_sol' ? 3.5 : 2.2)
          const value = +(base + irrigation + wave + rnd() * 2.4 - 1.2).toFixed(2)
          const quality = rnd() < 0.05 ? 'doubtful' : rnd() < 0.02 ? 'removed' : 'valid'
          measurements.push({
            id: mid++, palm: palm.code, palm_id: palm.id, treatment: treat.code, plot_id: palm.plot_id,
            variable: v.code, measured_at: `${iso}T${moment === '2h' ? '10' : moment === '24h' ? '13' : '06'}:30:00`,
            depth_cm: depth, moment, value, unit: v.unit, quality, source: rnd() < 0.25 ? 'import' : 'terrain',
          })
        })
      })
    })
  }
}

// ---------- Helpers ----------
const json = (res, code, body) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)) }
const bad = (res, code, detail) => json(res, code, { detail })
const auth = req => {
  const h = req.headers.authorization || ''
  return tokens.get(h.replace(/^Bearer /, '')) || null
}
const readBody = req => new Promise(r => {
  let b = ''
  req.on('data', c => b += c)
  req.on('end', () => {
    if ((req.headers['content-type'] || '').includes('application/json')) {
      try { r(JSON.parse(b || '{}')) } catch { r({}) }
    } else {
      r(Object.fromEntries(new URLSearchParams(b)))
    }
  })
})
const avg = arr => arr.length ? +(arr.reduce((s, x) => s + x, 0) / arr.length).toFixed(2) : 0

// ---------- Endpoints ----------
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`)
  const path = url.pathname
  const q = Object.fromEntries(url.searchParams)
  req.body = await readBody(req)

  // ---- auth ----
  if (path === '/api/auth/login') {
    const u = users.find(x => x.username === req.body.username)
    if (!u || req.body.password !== 'demo') return bad(res, 401, 'Identifiant ou mot de passe incorrect')
    const token = randomBytes(12).toString('hex')
    tokens.set(token, u)
    return json(res, 200, { access_token: token, token_type: 'bearer', user: u })
  }

  if (path === '/api/auth/me') {
    const u = auth(req)
    if (!u) return bad(res, 401, 'Session expirée')
    return json(res, 200, u)
  }

  if (path === '/api/stats/summary') {
    const valid = measurements.filter(m => m.quality === 'valid')
    const dates = valid.map(m => m.measured_at).sort()
    return json(res, 200, {
      palms: palms.length, measurements: measurements.length,
      by_quality: {
        valid: measurements.filter(m => m.quality === 'valid').length,
        doubtful: measurements.filter(m => m.quality === 'doubtful').length,
        removed: measurements.filter(m => m.quality === 'removed').length,
      },
      first: dates[0] || null, last: dates[dates.length - 1] || null, has_demo_data: true,
    })
  }
  if (path === '/api/variables') return json(res, 200, variables)
  if (path === '/api/plots') return json(res, 200, plots)
  if (path === '/api/treatments') return json(res, 200, treatments)
  if (path === '/api/blocks') return json(res, 200, blocks)
  if (path === '/api/palms') return json(res, 200, palms)
  if (path === '/api/stats/moments') return json(res, 200, moments)

  if (path === '/api/stats/depth-profile') {
    const rows = measurements
      .filter(m => m.quality === 'valid' && m.variable === (q.variable || '')
        && (!q.plot_id || m.plot_id === +q.plot_id) && (!q.moment || m.moment === q.moment)
        && (!q.date_from || m.measured_at >= q.date_from) && (!q.date_to || m.measured_at <= q.date_to + 'T23:59'))
    const groups = new Map()
    rows.forEach(m => {
      const k = `${m.treatment}|${m.depth_cm}`
      const g = groups.get(k) || { treatment: m.treatment, depth_cm: m.depth_cm, values: [] }
      g.values.push(m.value); groups.set(k, g)
    })
    return json(res, 200, [...groups.values()].map(g => ({ treatment: g.treatment, depth_cm: g.depth_cm, mean: avg(g.values) })))
  }

  if (path === '/api/stats/timeseries') {
    const rows = measurements
      .filter(m => m.quality === 'valid' && m.variable === (q.variable || '')
        && (!q.plot_id || m.plot_id === +q.plot_id) && (!q.moment || m.moment === q.moment)
        && (!q.depth_cm || m.depth_cm === +q.depth_cm)
        && (!q.date_from || m.measured_at >= q.date_from) && (!q.date_to || m.measured_at <= q.date_to + 'T23:59'))
    const groups = new Map()
    rows.forEach(m => {
      const k = `${m.treatment}|${m.measured_at.slice(0, 10)}`
      const g = groups.get(k) || { treatment: m.treatment, date: m.measured_at.slice(0, 10), values: [] }
      g.values.push(m.value); groups.set(k, g)
    })
    const out = [...groups.values()].map(g => ({ treatment: g.treatment, date: g.date, mean: avg(g.values) }))
    return json(res, 200, out.sort((a, b) => a.date < b.date ? -1 : 1))
  }

  if (path === '/api/measurements' && req.method === 'GET') {
    let rows = measurements.filter(m => m.quality !== 'removed'
      && m.variable === (q.variable || '') && (!q.plot_id || m.plot_id === +q.plot_id)
      && (!q.moment || m.moment === q.moment) && (!q.depth_cm || m.depth_cm === +q.depth_cm)
      && (!q.date_from || m.measured_at >= q.date_from) && (!q.date_to || m.measured_at <= q.date_to + 'T23:59'))
      .sort((a, b) => b.measured_at.localeCompare(a.measured_at))
    const offset = +(q.offset || 0), limit = +(q.limit || 15)
    return json(res, 200, rows.slice(offset, offset + limit))
  }

  if (path === '/api/measurements' && req.method === 'POST') {
    const v = variables.find(x => x.code === req.body.variable_code)
    let quality = 'valid'
    if (v && (req.body.value < v.min_value || req.body.value > v.max_value)) quality = 'doubtful'
    const row = {
      id: mid++, palm: req.body.palm_code, palm_id: palms.find(p => p.code === req.body.palm_code)?.id,
      treatment: treatments.find(t => t.id === palms.find(p => p.code === req.body.palm_code)?.treatment_id)?.code,
      plot_id: palms.find(p => p.code === req.body.palm_code)?.plot_id,
      variable: req.body.variable_code, measured_at: req.body.measured_at, depth_cm: req.body.depth_cm,
      moment: req.body.moment || '', value: req.body.value, unit: v?.unit || '', quality, source: 'terrain',
    }
    measurements.unshift(row)
    return json(res, 200, row)
  }

  const patchM = path.match(/^\/api\/measurements\/(\d+)$/)
  if (patchM && req.method === 'PATCH') {
    const m = measurements.find(x => x.id === +patchM[1])
    if (!m) return bad(res, 404, 'Mesure introuvable')
    Object.assign(m, req.body)
    return json(res, 200, m)
  }

  if (path === '/api/measurements/export.csv') {
    const rows = measurements.filter(m => m.variable === (q.variable || ''))
    const csv = 'date,palmier,traitement,profondeur,moment,valeur,unite,qualite,source\n' + rows.map(m =>
      [m.measured_at, m.palm, m.treatment, m.depth_cm, m.moment, m.value, m.unit, m.quality, m.source].join(',')).join('\n')
    res.writeHead(200, { 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename="mesures.csv"' })
    return res.end(csv)
  }

  if (path === '/api/measurements/import') {
    // Multipart is not parsed: the mock just simulates a realistic dry-run report.
    const dry = q.dry_run === 'true' || q.dry_run === '1'
    return json(res, 200, {
      dry_run: dry, total_rows: 24, accepted: dry ? 21 : 21, rejected: 3,
      inserted: dry ? 0 : 21,
      errors: [
        { line: 4, message: 'Palmier P9-ZZ-01 inconnu' },
        { line: 12, message: 'Valeur 92 hors plage plausible (0–60 %)' },
        { line: 18, message: 'Date 31/02/2026 invalide' },
      ],
      warnings: [{ line: 7, message: 'Profondeur absente, enregistrée comme mesure de surface' }],
    })
  }

  if (path === '/api/users' && req.method === 'GET') return json(res, 200, users)
  const userM = path.match(/^\/api\/users\/(\d+)$/)
  if (userM && req.method === 'PATCH') {
    const target = users.find(x => x.id === +userM[1])
    if (!target) return bad(res, 404, 'Utilisateur introuvable')
    const { password, ...patch } = req.body
    Object.assign(target, patch)
    return json(res, 200, target)
  }
  if (path === '/api/users' && req.method === 'POST') {
    const nu = { id: users.length + 1, is_active: true, ...req.body }
    users.push(nu)
    return json(res, 200, nu)
  }

  if (path === '/api/plots' && req.method === 'POST') { const p = { id: plots.length + 1, ...req.body }; plots.push(p); return json(res, 200, p) }
  if (path === '/api/treatments' && req.method === 'POST') { const t = { id: treatments.length + 1, ...req.body }; treatments.push(t); return json(res, 200, t) }
  if (path === '/api/palms' && req.method === 'POST') { const p = { id: palms.length + 1, ...req.body }; palms.push(p); return json(res, 200, p) }
  if (path === '/api/variables' && req.method === 'POST') { const v = { id: variables.length + 1, ...req.body }; variables.push(v); return json(res, 200, v) }

  bad(res, 404, `Route inconnue : ${path}`)
})

// login body comes as form-encoded, not JSON — parse it before routing
server.on('request', (req, res) => { /* placeholder to keep a single listener */ })
server.listen(PORT, () => console.log(`Mock API ready on http://localhost:${PORT} — login: any username + password "demo"`))
