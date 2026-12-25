// Thin wrapper around fetch: adds the token, turns errors into messages.
let token = null
try { token = sessionStorage.getItem('token') } catch { /* storage unavailable */ }

export function setToken(t) {
  token = t
  try { t ? sessionStorage.setItem('token', t) : sessionStorage.removeItem('token') } catch { /* ignore */ }
}
export const hasToken = () => !!token

async function parse(res) {
  if (res.status === 401 && token) {          // expired session
    setToken(null)
    window.location.assign('/login')
    throw new Error('Session expirée')
  }
  if (!res.ok) {
    let msg = `Erreur ${res.status}`
    try {
      const j = await res.json()
      msg = typeof j.detail === 'string' ? j.detail
        : Array.isArray(j.detail) ? j.detail.map(d => `${(d.loc || []).slice(1).join('.')}: ${d.msg}`).join(' ; ') : msg
    } catch { /* not JSON */ }
    throw new Error(msg)
  }
  return res
}

const headers = (extra = {}) => (token ? { Authorization: `Bearer ${token}`, ...extra } : extra)
const qs = (params = {}) => {
  const p = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => { if (v !== '' && v != null) p.set(k, v) })
  const s = p.toString()
  return s ? `?${s}` : ''
}

export const api = {
  async login(username, password) {
    const body = new URLSearchParams({ username, password })
    const res = await fetch('/api/auth/login', { method: 'POST', body })
    if (!res.ok) throw new Error(res.status === 401 ? 'Identifiant ou mot de passe incorrect' : `Erreur ${res.status}`)
    return res.json()
  },
  async get(path, params) { return (await parse(await fetch(path + qs(params), { headers: headers() }))).json() },
  async send(method, path, json) {
    const res = await fetch(path, { method, headers: headers({ 'Content-Type': 'application/json' }), body: JSON.stringify(json) })
    return (await parse(res)).json()
  },
  async upload(path, file, params) {
    const fd = new FormData()
    fd.append('file', file)
    return (await parse(await fetch(path + qs(params), { method: 'POST', headers: headers(), body: fd }))).json()
  },
  async download(path, params, filename) {
    const res = await parse(await fetch(path + qs(params), { headers: headers() }))
    const url = URL.createObjectURL(await res.blob())
    const a = document.createElement('a')
    a.href = url; a.download = filename; a.click()
    URL.revokeObjectURL(url)
  },
}
