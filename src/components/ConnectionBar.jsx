import { useRef, useState } from 'react'
import { mkRequest, safeBase64 } from '../api/mikrotik'
import useStore from '../store/useStore'
import { useToast } from '../hooks/useToast'

export default function ConnectionBar({ onConnected }) {
  const toast = useToast()

  // FIX: removed unused `auth` read — only setAuth is needed here
  const setConnected = useStore((s) => s.setConnected)
  const setAuth      = useStore((s) => s.setAuth)
  const disconnect   = useStore((s) => s.disconnect)
  const addLog       = useStore((s) => s.addLog)
  const connected    = useStore((s) => s.connected)

  const [loading, setLoading]   = useState(false)
  const [showHelp, setShowHelp] = useState(false)

  const ipRef   = useRef()
  const userRef = useRef()
  const passRef = useRef()

  async function handleConnect() {
    const ip   = ipRef.current.value.trim()
    const user = userRef.current.value.trim()
    const pass = passRef.current.value

    if (!ip)   return toast('Enter the router IP address', 'err')
    if (!user) return toast('Enter a username', 'err')
    if (!/^[a-zA-Z0-9.\-]+$/.test(ip)) return toast('Invalid IP / hostname', 'err')

    const envTarget = import.meta.env.VITE_ROUTER_URL || 'https://192.168.88.1'
    if (!envTarget.includes(ip)) {
      addLog(
        `Proxy target is "${envTarget}". If requests fail, set VITE_ROUTER_URL=${ip} in .env.local and restart dev server.`,
        'warn'
      )
    }

    const encodedAuth = safeBase64(`${user}:${pass}`)
    setAuth(encodedAuth)
    setLoading(true)
    setShowHelp(false)

    try {
      const identity = await mkRequest('/system/identity', encodedAuth)
      const name = String(identity?.name ?? ip)
      setConnected(true, `${name} · ${ip}`)
      addLog(`Connected to "${name}" at ${ip}`, 'ok')
      toast(`Connected to ${name}`, 'ok')
      onConnected?.()
    } catch (e) {
      setAuth('')
      const isFetch = e.message === 'Failed to fetch' || e.message.includes('NetworkError')
      if (isFetch) {
        setShowHelp(true)
        addLog('Failed to fetch — check the notice above for diagnosis steps.', 'err')
      } else {
        addLog(`Connection error: ${e.message}`, 'err')
      }
      toast(isFetch ? 'Network blocked — see notice' : `Failed: ${e.message}`, 'err')
    } finally {
      setLoading(false)
    }
  }

  function handleDisconnect() {
    disconnect()
    addLog('Disconnected.', 'warn')
  }

  const onEnter = (e) => { if (e.key === 'Enter') handleConnect() }

  return (
    <section
      className="glass card animate-fade-in"
      style={{ marginBottom: '2rem' }}
    >
      <h2 style={{ marginBottom: '1.25rem', fontSize: '1rem' }}>Router Connection</h2>

      {showHelp && (
        <div style={{
          marginBottom: 16,
          background: 'rgba(245, 158, 11, 0.06)',
          border: '1px solid rgba(245, 158, 11, 0.3)',
          borderRadius: 'var(--radius, 10px)',
          padding: '14px 16px',
          fontSize: 12,
          lineHeight: 1.8,
          color: '#fbbf24',
        }}>
          <strong>⚠ "Failed to fetch" checklist:</strong><br />
          <strong>1.</strong> In <code>.env.local</code> set <code>VITE_ROUTER_URL=https://&lt;router-ip&gt;</code> then restart <code>npm run dev</code>.<br />
          <strong>2.</strong> Ping the router from your terminal to confirm you're on the same LAN.<br />
          <strong>3.</strong> On MikroTik run <code>/ip service print</code> — ensure <code>www-ssl</code> (443) is enabled.<br />
          <strong>4.</strong> If only HTTP is enabled, change to <code>VITE_ROUTER_URL=http://&lt;ip&gt;</code>.
        </div>
      )}

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div style={{ flex: '1 1 190px' }}>
          <label className="label">Router IP / Hostname</label>
          <input ref={ipRef} className="input" type="text"
            placeholder="192.168.88.1" autoComplete="off" spellCheck="false"
            onKeyDown={onEnter} defaultValue="192.168.88.1" />
        </div>
        <div style={{ flex: '1 1 130px' }}>
          <label className="label">Username</label>
          <input ref={userRef} className="input" type="text"
            placeholder="admin" autoComplete="username" onKeyDown={onEnter} />
        </div>
        <div style={{ flex: '1 1 140px' }}>
          <label className="label">Password</label>
          <input ref={passRef} className="input" type="password"
            placeholder="••••••••" autoComplete="current-password" onKeyDown={onEnter} />
        </div>

        {!connected ? (
          <button className="btn-primary" onClick={handleConnect} disabled={loading}>
            {loading ? <><span className="spinner" /> Connecting…</> : 'Connect & Sync'}
          </button>
        ) : (
          <button className="btn btn-ghost" onClick={handleDisconnect}>
            Disconnect
          </button>
        )}
      </div>

      <p style={{ marginTop: 10, fontSize: 11, color: 'var(--text-dim)' }}>
        Proxy target:{' '}
        <code style={{ color: 'var(--accent2)', fontFamily: 'var(--font-mono)' }}>
          {import.meta.env.VITE_ROUTER_URL || 'https://192.168.88.1 (default)'}
        </code>
        {' '}— edit <code>.env.local</code> and restart dev server to change.
      </p>
    </section>
  )
}
