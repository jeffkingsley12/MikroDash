import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'

const ToastContext = createContext(null)
let _id = 0

// FIX: Cap the toast queue to prevent viewport overflow during error storms.
// When many polling hooks fail simultaneously (e.g. during a network outage),
// the previous implementation would push unlimited toasts onto the screen.
const MAX_TOASTS = 5

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  // FIX: Track all active timeout IDs so they can be cleared on unmount.
  // Previously, setTimeout callbacks continued calling setToasts after
  // ToastProvider unmounted, producing React "Can't perform state update on
  // an unmounted component" warnings and wasted work.
  const timeoutIds = useRef(new Set())

  // Clear all pending timeouts when the provider unmounts.
  useEffect(() => {
    return () => {
      timeoutIds.current.forEach((id) => clearTimeout(id))
    }
  }, [])

  const push = useCallback((msg, type = 'info', durationMs = 3500) => {
    const id = ++_id

    setToasts((prev) => {
      // FIX: Enforce MAX_TOASTS cap — evict the oldest toast(s) if needed so
      // the new one always fits. The user sees the most recent errors, which
      // are the most actionable.
      const next = [...prev, { id, msg, type }]
      return next.length > MAX_TOASTS ? next.slice(next.length - MAX_TOASTS) : next
    })

    const timeoutId = setTimeout(() => {
      setToasts((t) => t.filter((x) => x.id !== id))
      timeoutIds.current.delete(timeoutId)
    }, durationMs)

    timeoutIds.current.add(timeoutId)
  }, [])

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="toast-container">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type}`}>{t.msg}</div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  // FIX: Throw a descriptive error instead of returning null.
  // Previously, useToast() outside a provider silently returned null, and every
  // call-site `toast('msg', 'ok')` produced a cryptic "null is not a function"
  // TypeError with a confusing stack trace.
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx
}
