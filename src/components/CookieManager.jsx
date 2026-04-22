import { useCallback, useState } from 'react'
import { getHotspotCookies, deleteHotspotCookie } from '../api/mikrotik'
import useStore from '../store/useStore'
import { useToast } from '../hooks/useToast'
import { useModal } from '../hooks/useModal'
import { usePolling } from '../hooks/usePolling'
import { Cookie, Trash2, Clock, User } from 'lucide-react'

export default function CookieManager() {
  const toast = useToast()
  const { openModal } = useModal()
  const auth = useStore((s) => s.auth)
  const connected = useStore((s) => s.connected)
  const addLog = useStore((s) => s.addLog)

  const [cookies, setCookies] = useState([])
  const [loading, setLoading] = useState(true)
  const [deletingId, setDeletingId] = useState(null)

  const fetchCookies = useCallback(async () => {
    if (!auth) return
    try {
      const data = await getHotspotCookies(auth)
      setCookies(Array.isArray(data) ? data : (data ? [data] : []))
    } catch (e) {
      addLog(`Cookie fetch error: ${e.message}`, 'err')
      if (e.status === 401) useStore.getState().disconnect()
    } finally {
      setLoading(false)
    }
  }, [auth, addLog])

  usePolling(fetchCookies, 30_000, connected)

  const handleDelete = async (cookie) => {
    const result = await openModal({
      title: 'Remove Cookie?',
      message: `Remove session cookie for user "${cookie.user}"? This will require them to log in again.`,
      type: 'warning',
      confirmText: 'Remove',
      confirmDanger: true,
    })

    if (!result.confirmed) return

    setDeletingId(cookie['.id'])
    try {
      await deleteHotspotCookie(auth, cookie['.id'])
      addLog(`Cookie removed for: ${cookie.user}`, 'warn')
      toast(`Cookie removed for ${cookie.user}`, 'warn')
      fetchCookies()
    } catch (e) {
      addLog(`Remove cookie failed: ${e.message}`, 'err')
      toast(`Failed to remove cookie: ${e.message}`, 'err')
    } finally {
      setDeletingId(null)
    }
  }

  const formatDuration = (seconds) => {
    if (!seconds || seconds === '0') return '—'
    const days = Math.floor(seconds / 86400)
    const hours = Math.floor((seconds % 86400) / 3600)
    const mins = Math.floor((seconds % 3600) / 60)
    if (days > 0) return `${days}d ${hours}h`
    if (hours > 0) return `${hours}h ${mins}m`
    return `${mins}m`
  }

  if (loading && cookies.length === 0) {
    return (
      <div className="glass card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: '1.5rem' }}>
          <Cookie size={20} style={{ color: 'var(--accent)' }} />
          <h2>Session Cookies</h2>
        </div>
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-dim)' }}>
          Loading cookies…
        </div>
      </div>
    )
  }

  return (
    <div className="glass card animate-fade-in">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: '1.5rem' }}>
        <Cookie size={20} style={{ color: 'var(--accent)' }} />
        <h2>Session Cookies</h2>
        <span style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--text-dim)' }}>
          {cookies.length} active
        </span>
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--glass-border)', color: 'var(--text-dim)' }}>
              <th style={{ padding: '0 1rem 10px' }}>User</th>
              <th style={{ padding: '0 1rem 10px' }}>MAC Address</th>
              <th style={{ padding: '0 1rem 10px' }}>IP Address</th>
              <th style={{ padding: '0 1rem 10px' }}>Session Time</th>
              <th style={{ padding: '0 1rem 10px', textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {cookies.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-dim)' }}>
                  No active session cookies. Cookies are created when users log in with "remember me".
                </td>
              </tr>
            ) : (
              cookies.map((c) => (
                <tr key={c['.id']} style={{ borderBottom: '1px solid var(--glass-border)' }}>
                  <td style={{ padding: '1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <User size={14} style={{ color: 'var(--accent2)' }} />
                      <span style={{ fontWeight: 600 }}>{c.user}</span>
                    </div>
                  </td>
                  <td style={{ padding: '1rem', fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-dim)' }}>
                    {c['mac-address']}
                  </td>
                  <td style={{ padding: '1rem', fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--accent2)' }}>
                    {c.address}
                  </td>
                  <td style={{ padding: '1rem' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-dim)' }}>
                      <Clock size={14} />
                      {formatDuration(c['uptime-secs'])}
                    </span>
                  </td>
                  <td style={{ padding: '1rem', textAlign: 'right' }}>
                    <button
                      className="btn-icon"
                      onClick={() => handleDelete(c)}
                      disabled={deletingId === c['.id']}
                      title="Remove cookie"
                      style={{ color: 'var(--danger)' }}
                    >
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
