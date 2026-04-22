import { useCallback, useState } from 'react'
import { Activity, Power, PowerOff } from 'lucide-react'
import useStore from '../store/useStore'
import { getInterfaces, setInterfaceDisabled } from '../api/mikrotik'
import { usePolling } from '../hooks/usePolling'

export default function Interfaces() {
  const auth      = useStore((s) => s.auth)
  const addLog    = useStore((s) => s.addLog)
  const connected = useStore((s) => s.connected)

  const [interfaces, setInterfaces] = useState([])
  const [loading, setLoading]       = useState(true)
  const [togglingId, setTogglingId] = useState(null)

  // FIX: replaced manual setInterval inside useEffect with usePolling hook.
  // This gives stable cleanup, Page Visibility support, and instant first fetch.
  const fetchInterfaces = useCallback(async () => {
    if (!auth) return
    try {
      const data = await getInterfaces(auth)
      setInterfaces(data ?? [])
    } catch (err) {
      addLog(`Interfaces Error: ${err.message}`, 'error')
      if (err.status === 401) useStore.getState().disconnect()
    } finally {
      setLoading(false)
    }
  }, [auth, addLog])

  usePolling(fetchInterfaces, 10_000, connected)

  const handleToggle = async (iface) => {
    const newDisabled = iface.disabled !== 'true' // toggle
    setTogglingId(iface['.id'])
    addLog(`${newDisabled ? 'Disabling' : 'Enabling'} interface ${iface.name}…`, 'info')
    try {
      await setInterfaceDisabled(auth, iface['.id'], newDisabled)
      addLog(`Interface ${iface.name} ${newDisabled ? 'disabled' : 'enabled'}.`, 'success')
      fetchInterfaces()
    } catch (err) {
      addLog(`Failed to toggle interface: ${err.message}`, 'error')
    } finally {
      setTogglingId(null)
    }
  }

  if (loading) {
    return <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-dim)' }}>Loading interfaces…</div>
  }

  return (
    <div>
      <div style={{ marginBottom: '2rem' }}>
        <h1 className="text-gradient" style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>Network Interfaces</h1>
        <p style={{ color: 'var(--text-dim)' }}>Manage physical and virtual interfaces and monitor status.</p>
      </div>

      <div className="glass card animate-fade-in">
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--glass-border)', color: 'var(--text-dim)' }}>
                {['Name', 'Type', 'Status', 'MAC Address', 'Comment', 'Action'].map((h) => (
                  <th key={h} style={{ padding: '0 1rem 0.875rem' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {interfaces.map((iface) => {
                const isEnabled = iface.disabled !== 'true'
                return (
                  <tr key={iface['.id']} className="glass-hover"
                    style={{ borderBottom: '1px solid var(--glass-border)' }}>
                    <td style={{ padding: '1rem', fontWeight: 600 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        {iface.name}
                        {iface.running === 'true' && <Activity size={13} style={{ color: 'var(--success)' }} />}
                      </div>
                    </td>
                    <td style={{ padding: '1rem' }}>
                      <span style={{
                        background: 'rgba(255,255,255,0.05)',
                        padding: '3px 8px', borderRadius: 6,
                        fontSize: '0.75rem', textTransform: 'uppercase',
                        fontFamily: 'var(--font-mono)',
                      }}>{iface.type}</span>
                    </td>
                    <td style={{ padding: '1rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div style={{
                          width: 8, height: 8, borderRadius: '50%',
                          background: isEnabled ? 'var(--success)' : 'var(--danger)',
                        }} />
                        <span style={{ color: isEnabled ? 'var(--success)' : 'var(--text-dim)' }}>
                          {isEnabled ? 'Enabled' : 'Disabled'}
                        </span>
                      </div>
                    </td>
                    <td style={{ padding: '1rem', fontFamily: 'var(--font-mono)', color: 'var(--text-dim)', fontSize: '0.8rem' }}>
                      {iface['mac-address'] || 'N/A'}
                    </td>
                    <td style={{ padding: '1rem', color: 'var(--text-dim)', fontSize: '0.875rem' }}>
                      {iface.comment || '—'}
                    </td>
                    <td style={{ padding: '1rem', textAlign: 'right' }}>
                      <button
                        onClick={() => handleToggle(iface)}
                        disabled={togglingId === iface['.id']}
                        className="glass"
                        style={{
                          padding: '7px 14px', borderRadius: 10, fontSize: '0.8rem',
                          display: 'inline-flex', alignItems: 'center', gap: 6,
                          color: isEnabled ? 'var(--danger)' : 'var(--success)',
                          opacity: togglingId === iface['.id'] ? 0.5 : 1,
                          cursor: togglingId === iface['.id'] ? 'not-allowed' : 'pointer',
                        }}
                      >
                        {togglingId === iface['.id']
                          ? <span className="spinner" />
                          : isEnabled ? <PowerOff size={13} /> : <Power size={13} />}
                        {togglingId === iface['.id'] ? '…' : isEnabled ? 'Disable' : 'Enable'}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
