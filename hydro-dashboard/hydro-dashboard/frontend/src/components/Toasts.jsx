import { createContext, useCallback, useContext, useRef, useState } from 'react'

// Toast system: pages call toast.push({ kind, title, text }) and stay decoupled
// from layout. Toasts auto-dismiss after ~5s.
const ToastCtx = createContext(null)
export const useToast = () => useContext(ToastCtx)

export function ToastHost({ children }) {
  const [items, setItems] = useState([])
  const idRef = useRef(0)

  const push = useCallback((t) => {
    const id = ++idRef.current
    setItems(list => [...list, { id, kind: 'info', ...t }])
    setTimeout(() => setItems(list => list.filter(x => x.id !== id)), 5200)
  }, [])

  const dismiss = id => setItems(list => list.filter(x => x.id !== id))

  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="region" aria-label="Notifications">
        {items.map(t => (
          <div key={t.id} className={`toast ${t.kind}`} role={t.kind === 'error' ? 'alert' : 'status'}>
            <span className="t-ico" aria-hidden="true">
              {t.kind === 'ok' ? '✓' : t.kind === 'error' ? '!' : 'i'}
            </span>
            <div>
              <b>{t.title}</b>
              {t.text && <span>{t.text}</span>}
            </div>
            <button className="ghost" style={{ marginLeft: 'auto', padding: '4px 8px' }} aria-label="Fermer" onClick={() => dismiss(t.id)}>×</button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}
