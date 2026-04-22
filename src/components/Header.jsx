import useStore from '../store/useStore'

export default function Header() {
  const connected  = useStore((s) => s.connected)
  const routerName = useStore((s) => s.routerName)

  return (
    <header style={{
      background: 'var(--surface)',
      borderBottom: '1px solid var(--border)',
      padding: '0 24px',
      height: 56,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      position: 'sticky',
      top: 0,
      zIndex: 100,
    }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        fontFamily: 'var(--font-mono)',
        fontWeight: 600,
        fontSize: 15,
        color: 'var(--accent)',
        letterSpacing: '0.02em',
      }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="2"/>
          <path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49m11.31-2.82a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14"/>
        </svg>
        MK·HOTSPOT
      </div>

      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: 7,
        fontFamily: 'var(--font-mono)',
        fontSize: 11,
        background: 'var(--surface2)',
        border: `1px solid ${connected ? 'var(--success)' : 'var(--border)'}`,
        padding: '4px 12px',
        borderRadius: 20,
        color: connected ? 'var(--success)' : 'var(--muted)',
        transition: 'border-color .3s, color .3s',
      }}>
        <span style={{
          width: 7, height: 7,
          borderRadius: '50%',
          background: connected ? 'var(--success)' : 'var(--muted)',
          boxShadow: connected ? '0 0 6px var(--success)' : 'none',
          flexShrink: 0,
          transition: 'background .3s',
        }} />
        {connected ? routerName : 'Disconnected'}
      </div>
    </header>
  )
}
