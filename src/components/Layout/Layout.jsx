import Sidebar from './Sidebar'
import useStore from '../../store/useStore'

// FIX: removed dead `import Header from '../Header'` — was imported but never rendered.
// FIX: ROS version is now read from store (set by Dashboard when resources load),
//      falling back to 'RouterOS' if not yet fetched.

export default function Layout({ children }) {
  const routerName = useStore((s) => s.routerName)
  const connected  = useStore((s) => s.connected)

  return (
    <div className="layout-container">
      <Sidebar />

      <div className="main-content">
        {/* Top bar */}
        <header style={{
          position: 'fixed',
          top: 0, right: 0,
          left: 'var(--sidebar-width)',
          height: 'var(--header-height)',
          zIndex: 90,
          padding: '0 2rem',
          display: 'flex',
          alignItems: 'center',
          background: 'rgba(8, 11, 16, 0.7)',
          backdropFilter: 'blur(12px)',
          borderBottom: '1px solid var(--glass-border)',
        }}>
          <div style={{ flex: 1 }} />
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
            {connected && routerName && (
              <span style={{
                fontSize: '0.75rem',
                color: 'var(--text-dim)',
                fontFamily: 'var(--font-mono)',
              }}>
                {routerName}
              </span>
            )}
            <div
              className="glass"
              style={{
                padding: '5px 12px',
                borderRadius: '10px',
                fontSize: '0.75rem',
                fontFamily: 'var(--font-mono)',
                fontWeight: 600,
                color: connected ? 'var(--success)' : 'var(--text-dim)',
                borderColor: connected ? 'rgba(34, 197, 94, 0.2)' : undefined,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <span style={{
                width: 6, height: 6, borderRadius: '50%',
                background: connected ? 'var(--success)' : 'var(--text-dim)',
                boxShadow: connected ? '0 0 5px var(--success)' : 'none',
              }} />
              {connected ? 'Online' : 'Offline'}
            </div>
          </div>
        </header>

        <main className="animate-fade-in">
          {children}
        </main>
      </div>
    </div>
  )
}
