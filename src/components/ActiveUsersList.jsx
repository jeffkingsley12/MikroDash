import { useCallback, useState } from 'react'
import { mkRequest, formatBytes } from '../api/mikrotik'
import useStore from '../store/useStore'
import { useToast } from '../hooks/useToast'
import { useModal } from '../hooks/useModal'
import { usePolling } from '../hooks/usePolling'
import { Users, Trash2, Wifi } from 'lucide-react'

export default function ActiveUsersList() {
  const toast = useToast()
  const { openModal } = useModal()
  const auth = useStore((s) => s.auth)
  const connected = useStore((s) => s.connected)
  const addLog = useStore((s) => s.addLog)

  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [kickingId, setKickingId] = useState(null)

  const fetchUsers = useCallback(async () => {
    if (!auth) return
    try {
      const data = await mkRequest('/ip/hotspot/active', auth)
      const list = Array.isArray(data) ? data : (data ? [data] : [])
      setUsers(list)
      addLog(`Hotspot active users: ${list.length} found`, 'info')
    } catch (e) {
      addLog(`Active users fetch error: ${e.message}`, 'err')
      if (e.status === 401) useStore.getState().disconnect()
    } finally {
      setLoading(false)
    }
  }, [auth, addLog])

  usePolling(fetchUsers, 15_000, connected)

  async function kickUser(id, username) {
    const result = await openModal({
      title: 'Disconnect User?',
      message: `Disconnect "${username}" from the hotspot?`,
      type: 'warning',
      confirmText: 'Disconnect',
      confirmDanger: true,
    })

    if (!result.confirmed) return

    setKickingId(id)
    try {
      await mkRequest(`/ip/hotspot/active/remove`, auth, 'POST', {
        '.id': id,
      })
      addLog(`User disconnected: ${username}`, 'warn')
      toast(`${username} disconnected`, 'warn')
      fetchUsers()
    } catch (e) {
      addLog(`Disconnect error: ${e.message}`, 'err')
      toast(`Disconnect failed: ${e.message}`, 'err')
    } finally {
      setKickingId(null)
    }
  }

  if (loading && users.length === 0) {
    return <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-dim)' }}>Loading active users…</div>
  }

  return (
    <div className="glass card animate-fade-in">
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: '1.5rem', gap: 12 }}>
        <div style={{ 
          background: 'rgba(16, 185, 129, 0.1)', 
          padding: '8px', borderRadius: '10px', color: 'var(--success)' 
        }}>
          <Wifi size={20} />
        </div>
        <h2 style={{ flex: 1 }}>Active Hotspot Users</h2>
        {users.length > 0 && (
          <span style={{ fontSize: 12, color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
            {users.length} online
          </span>
        )}
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--glass-border)', color: 'var(--text-dim)' }}>
              <th style={{ padding: '0 1rem 10px' }}>User</th>
              <th style={{ padding: '0 1rem 10px' }}>IP Address</th>
              <th style={{ padding: '0 1rem 10px' }}>MAC Address</th>
              <th style={{ padding: '0 1rem 10px' }}>Uptime</th>
              <th style={{ padding: '0 1rem 10px' }}>Downloaded</th>
              <th style={{ padding: '0 1rem 10px', textAlign: 'right' }}></th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-dim)', fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                  {connected ? 'No active hotspot users' : 'Connect to router to see users'}
                </td>
              </tr>
            ) : (
              users.map((u) => (
                <tr key={u['.id']} style={{ borderBottom: '1px solid var(--glass-border)' }}>
                  <td style={{ padding: '1rem', fontWeight: 600 }}>{u.user}</td>
                  <td style={{ padding: '1rem', fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--accent2)' }}>
                    {u.address}
                  </td>
                  <td style={{ padding: '1rem', fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-dim)' }}>
                    {u['mac-address'] ?? '—'}
                  </td>
                  <td style={{ padding: '1rem', color: 'var(--text-dim)', fontSize: 12 }}>
                    {u.uptime ?? '—'}
                  </td>
                  <td style={{ padding: '1rem', color: 'var(--text-dim)', fontSize: 12 }}>
                    {formatBytes(u['bytes-in'])}
                  </td>
                  <td style={{ padding: '1rem', textAlign: 'right' }}>
                    <button
                      className="glass"
                      style={{
                        padding: '5px 12px',
                        borderRadius: '8px',
                        fontSize: 12,
                        color: 'var(--danger)',
                        borderColor: 'rgba(239,68,68,0.2)',
                      }}
                      disabled={kickingId === u['.id']}
                      onClick={() => kickUser(u['.id'], u.user)}
                    >
                      {kickingId === u['.id'] ? '…' : 'Disconnect'}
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
