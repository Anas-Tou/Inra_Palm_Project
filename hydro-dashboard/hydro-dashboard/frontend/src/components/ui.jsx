// Small shared UI pieces used across pages.
export const ROLE_LABEL = { admin: 'Administrateur', saisie: 'Saisie', lecture: 'Lecture seule' }
export const QUALITY_LABEL = { valid: 'valide', doubtful: 'douteuse', removed: 'supprimée' }

// Inline SVG icons — stroke style, 20px, inherit currentColor.
const I = (props) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props} />
)

export const Icon = {
  dash: (p) => <I {...p}><path d="M3 13h8V3H3zM13 21h8V11h-8zM13 3v6h8V3zM3 21h8v-6H3z" /></I>,
  entry: (p) => <I {...p}><path d="M12 3v12M7 10l5 5 5-5M4 21h16" /></I>,
  admin: (p) => <I {...p}><path d="M12 2 4 5v6c0 5 3.5 9.3 8 11 4.5-1.7 8-6 8-11V5zM9.5 12l1.8 1.8L15 10" /></I>,
  palm: (p) => <I {...p}><path d="M12 22V11M12 11C9 6 5 5 2.5 6c2.5.5 5.5 2.5 7 5M12 11c3-5 7-6 9.5-5-2.5.5-5.5 2.5-7 5M12 12c-3.5-2-7.5-2-10 0 3 0 6 .5 8 2M12 12c3.5-2 7.5-2 10 0-3 0-6 .5-8 2M12 3v8" /></I>,
  water: (p) => <I {...p}><path d="M12 3c3.5 4.2 6 7.8 6 11a6 6 0 0 1-12 0c0-3.2 2.5-6.8 6-11z" /></I>,
  warn: (p) => <I {...p}><path d="M12 3 2.5 20h19zM12 10v4M12 17.5v.5" /></I>,
  calendar: (p) => <I {...p}><rect x="3" y="5" width="18" height="16" rx="2.5" /><path d="M8 3v4M16 3v4M3 10h18" /></I>,
  sun: (p) => <I {...p}><circle cx="12" cy="12" r="4.4" /><path d="M12 2.5v2.4M12 19v2.4M2.5 12h2.4M19 12h2.4M4.9 4.9l1.7 1.7M17.4 17.4l1.7 1.7M19.1 4.9l-1.7 1.7M6.6 17.4l-1.7 1.7" /></I>,
  moon: (p) => <I {...p}><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" /></I>,
  logout: (p) => <I {...p}><path d="M9 4H5.5A1.5 1.5 0 0 0 4 5.5v13A1.5 1.5 0 0 0 5.5 20H9M15 16l4-4-4-4M19 12H9" /></I>,
  menu: (p) => <I {...p}><path d="M4 7h16M4 12h16M4 17h16" /></I>,
  close: (p) => <I {...p}><path d="M5 5l14 14M19 5L5 19" /></I>,
  download: (p) => <I {...p}><path d="M12 3v12M7 10l5 5 5-5M4 21h16" /></I>,
  upload: (p) => <I {...p}><path d="M12 21V9M7 14l5-5 5 5M4 3h16" /></I>,
  check: (p) => <I {...p}><path d="M5 12.5l4.5 4.5L19 7" /></I>,
  file: (p) => <I {...p}><path d="M13 3H7a1.5 1.5 0 0 0-1.5 1.5v15A1.5 1.5 0 0 0 7 21h10a1.5 1.5 0 0 0 1.5-1.5V8zM13 3v5h5.5" /></I>,
  trash: (p) => <I {...p}><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6" /></I>,
  users: (p) => <I {...p}><circle cx="9" cy="8" r="3.5" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16.5 5.5a3 3 0 0 1 0 5.6M17.5 14.4c2 .8 3.5 2.8 3.5 5.6" /></I>,
  layers: (p) => <I {...p}><path d="M12 3 3 8l9 5 9-5zM3 12.5l9 5 9-5M3 17l9 5 9-5" /></I>,
  leaf: (p) => <I {...p}><path d="M4 20C4 11 10 4.5 20 4c-.5 9.5-7 16-16 16zM4 20c2.5-6 6.5-10 12-12" /></I>,
  eye: (p) => <I {...p}><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></I>,
  eyeOff: (p) => <I {...p}><path d="M4 4l16 16M10 5.9A7.5 7.5 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5s-1.2 2.1-3.2 3.8M6.7 6.9C4.3 8.6 2.5 12 2.5 12S6 18.5 12 18.5c1.4 0 2.6-.3 3.7-.9" /></I>,
  table: (p) => <I {...p}><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9.5h18M3 15h18M9.5 9.5V20" /></I>,
  spark: (p) => <I {...p}><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9z" /></I>,
}

// Avatar with initials
export function Avatar({ name = '' }) {
  const initials = name.trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase() || '?'
  return <span className="avatar" aria-hidden="true">{initials}</span>
}

// Badge for measurement quality
export function QualityBadge({ quality, children, ...rest }) {
  return <span className={`badge ${quality || 'neutral'}`} {...rest}>{children}</span>
}

// Skeleton loaders
export function SkelCards() {
  return (
    <div className="skel-cards" aria-hidden="true">
      {[0, 1, 2, 3].map(i => <div key={i} className="skel skel-card" />)}
    </div>
  )
}

export function SkelBlock({ h = 340 }) {
  return <div className="skel" style={{ height: h, margin: '10px 0' }} aria-hidden="true" />
}

export function SkelLines({ n = 6 }) {
  return (
    <div className="skel-lines" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => <div key={i} className="skel" style={{ height: 14 }} />)}
    </div>
  )
}

export function Empty({ icon, text, hint }) {
  return (
    <div className="empty">
      {icon}
      <b>{text}</b>
      {hint && <span>{hint}</span>}
    </div>
  )
}
