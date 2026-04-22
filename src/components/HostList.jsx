import { useCallback, useState } from 'react'
import { getHotspotHosts, mkRequest } from '../api/mikrotik'
import useStore from '../store/useStore'
import { useToast } from '../hooks/useToast'
import { useModal } from '../hooks/useModal'
import { usePolling } from '../hooks/usePolling'
import { Monitor, Smartphone, Trash2, ShieldAlert } from 'lucide-react'

export default function HostList() {
  const toast = useToast()
  const { openModal } = useModal()
  const auth = useStore((s) => s.auth)
  const connected = useStore((s) => s.connected)
  const addLog = useStore((s) => s.addLog)

  const [hosts, setHosts] = useState([])
  const [loading, setLoading] = useState(true)

  const fetchHosts = useCallback(async () => {
    if (!auth) return
    try {
      const data = await getHotspotHosts(auth)
      setHosts(Array.isArray(data) ? data : (data ? [data] : []))
    } catch (e) {
      addLog(`Host fetch error: ${e.message}`, 'err')
      if (e.status === 401) useStore.getState().disconnect()
    } finally {
      setLoading(false)
    }
  }, [auth, addLog])

  usePolling(fetchHosts, 10_000, connected)

  const removeHost = async (host) => {
    const result = await openModal({
      title: 'Remove Host?',
      message: `Disconnect device ${host['mac-address']}? It will be forced to re-authenticate.`,
      type: 'warning',
      confirmText: 'Remove',
      confirmDanger: true,
    })

    if (!result.confirmed) return

    try {
      await mkRequest(`/ip/hotspot/host/${encodeURIComponent(host['.id'])}`, auth, 'DELETE')
      toast('Host removed', 'ok')
      fetchHosts()
    } catch (e) {
      toast(`Failed: ${e.message}`, 'err')
      // FIX: Handle auth expiry consistently with every other component.
      // Previously this catch only called toast — an expired session silently
      // failed with no path to recovery. Now a 401 triggers disconnect() so
      // the app returns to the login screen.
      if (e.status === 401) useStore.getState().disconnect()
    }
  }

  return (
    <div className="glass card animate-fade-in">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: '1.5rem' }}>
        <Monitor size={20} style={{ color: 'var(--accent)' }} />
        <h2 style={{ flex: 1 }}>Connected Hosts</h2>
        <span style={{ fontSize: 12, color: 'var(--text-dim)' }}>{hosts.length} detected</span>
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--glass-border)', color: 'var(--text-dim)' }}>
              <th style={{ padding: '0 1rem 10px' }}>MAC Address</th>
              <th style={{ padding: '0 1rem 10px' }}>IP Address</th>
              <th style={{ padding: '0 1rem 10px' }}>Status</th>
              <th style={{ padding: '0 1rem 10px' }}>Server</th>
              <th style={{ padding: '0 1rem 10px', textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {hosts.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-dim)' }}>
                  No devices detected on hotspot interfaces.
                </td>
              </tr>
            ) : (
              hosts.map((h) => (
                <tr key={h['.id']} style={{ borderBottom: '1px solid var(--glass-border)' }}>
                  <td style={{ padding: '1rem', fontFamily: 'var(--font-mono)', fontSize: 13 }}>
                    {h['mac-address']}
                  </td>
                  <td style={{ padding: '1rem', fontFamily: 'var(--font-mono)', fontSize: 13, color: 'var(--accent2)' }}>
                    {h.address}
                  </td>
                  <td style={{ padding: '1rem' }}>
                    {h.authorized === 'true' ? (
                      <span style={{ color: 'var(--success)', fontSize: 12, display: 'flex', alignItems: 'center', gap: 4 }}>
                        <ShieldAlert size={12} /> Authorized
                      </span>
                    ) : (
                      <span style={{ color: 'var(--text-dim)', fontSize: 12 }}>Unauthorized</span>
                    )}
                  </td>
                  <td style={{ padding: '1rem', fontSize: 12 }}>{h.server || '—'}</td>
                  <td style={{ padding: '1rem', textAlign: 'right' }}>
                    <button className="btn-icon" onClick={() => removeHost(h)} style={{ color: 'var(--danger)' }}>
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
