import { createContext, useCallback, useContext, useEffect, useState } from 'react'

const ModalContext = createContext(null)

export function ModalProvider({ children }) {
  const [modal, setModal] = useState(null)
  const [resolveFn, setResolveFn] = useState(null)

  // FIX: Use the functional-updater form of setResolveFn so we can access the
  // *previous* resolver before overwriting it. Without this, calling openModal()
  // while a modal is already open silently overwrites resolveFn — the first
  // promise never settles, permanently hanging any `await openModal(...)` call.
  const openModal = useCallback((config) => {
    return new Promise((resolve) => {
      setResolveFn((prevResolve) => {
        // Resolve any existing pending modal as cancelled so it doesn't hang.
        prevResolve?.({ confirmed: false })
        return resolve
      })
      setModal(config)
    })
  }, [])

  const closeModal = useCallback((result = null) => {
    setModal(null)
    resolveFn?.(result)
    setResolveFn(null)
  }, [resolveFn])

  return (
    <ModalContext.Provider value={{ openModal, closeModal }}>
      {children}
      {modal && <ModalDialog config={modal} onClose={closeModal} />}
    </ModalContext.Provider>
  )
}

export function useModal() {
  const ctx = useContext(ModalContext)
  if (!ctx) throw new Error('useModal must be used within ModalProvider')
  return ctx
}

function ModalDialog({ config, onClose }) {
  const {
    title,
    message,
    type = 'info',
    confirmText = 'Confirm',
    cancelText = 'Cancel',
    confirmDanger = false,
    inputs = null,
    // FIX: New option — defaults to true, but auto-set false for danger modals
    // (see below). Prevents accidental backdrop clicks from silently cancelling
    // destructive confirmations (Delete Profile, Kick User, Disable Interface).
    allowBackdropClose,
  } = config

  // Danger modals must require an explicit button click to dismiss.
  const backdropClosable = allowBackdropClose ?? (type !== 'danger' && !confirmDanger)

  // FIX: Bind ESC key to close the modal. Without this, keyboard-only users
  // and power users have no way to dismiss the overlay.
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose({ confirmed: false })
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [onClose])

  const [formData, setFormData] = useState(() => {
    if (!inputs) return {}
    return inputs.reduce((acc, input) => {
      acc[input.name] = input.defaultValue || ''
      return acc
    }, {})
  })

  const handleSubmit = (e) => {
    e.preventDefault()
    onClose({ confirmed: true, data: inputs ? formData : null })
  }

  const typeColors = {
    info: 'var(--accent)',
    success: 'var(--success)',
    warning: 'var(--warning)',
    danger: 'var(--danger)',
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgba(0,0,0,0.7)',
        backdropFilter: 'blur(4px)',
      }}
      // FIX: Only allow backdrop-click dismissal for non-destructive modals.
      onClick={backdropClosable ? () => onClose({ confirmed: false }) : undefined}
    >
      <div
        className="glass card"
        style={{
          width: '100%',
          maxWidth: 420,
          margin: '1rem',
          animation: 'fadeIn 0.2s ease',
          borderTop: `3px solid ${typeColors[type]}`,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 style={{ marginBottom: '0.75rem', color: typeColors[type] }}>{title}</h3>
        {message && (
          <p style={{ color: 'var(--text-dim)', marginBottom: '1.5rem', lineHeight: 1.6 }}>
            {message}
          </p>
        )}

        {inputs && (
          <form onSubmit={handleSubmit} style={{ marginBottom: '1.5rem' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {inputs.map((input) => (
                <div key={input.name}>
                  <label className="label">{input.label}</label>
                  {input.type === 'select' ? (
                    <select
                      className="select"
                      value={formData[input.name]}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, [input.name]: e.target.value }))
                      }
                      required={input.required}
                    >
                      {input.options.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  ) : input.type === 'textarea' ? (
                    <textarea
                      className="input"
                      value={formData[input.name]}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, [input.name]: e.target.value }))
                      }
                      required={input.required}
                      rows={input.rows || 3}
                      style={{ resize: 'vertical' }}
                    />
                  ) : (
                    <input
                      className="input"
                      type={input.type || 'text'}
                      value={formData[input.name]}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, [input.name]: e.target.value }))
                      }
                      required={input.required}
                      min={input.min}
                      max={input.max}
                      placeholder={input.placeholder}
                    />
                  )}
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => onClose({ confirmed: false })}
              >
                {cancelText}
              </button>
              <button
                type="submit"
                className="btn-primary"
                style={confirmDanger ? { background: 'var(--danger)' } : undefined}
              >
                {confirmText}
              </button>
            </div>
          </form>
        )}

        {!inputs && (
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
            <button className="btn btn-ghost" onClick={() => onClose({ confirmed: false })}>
              {cancelText}
            </button>
            <button
              className="btn-primary"
              style={confirmDanger ? { background: 'var(--danger)' } : undefined}
              onClick={() => onClose({ confirmed: true })}
            >
              {confirmText}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
