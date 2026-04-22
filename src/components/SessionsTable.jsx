import { useCallback, useRef, useState } from 'react'
import { getHotspotActive, mkRequest, formatBytes } from '../api/mikrotik'
import useStore from '../store/useStore'
import { useToast } from '../hooks/useToast'
import { useModal } from '../hooks/useModal'
import { usePolling } from '../hooks/usePolling'

const POLL_MS = 10_000

export default function SessionsTable() {
  const toast       = useToast()
  const { openModal } = useModal()
  const sessions    = useStore((s) => s.sessions)
  const setSessions = useStore((s) => s.setSessions)
  const auth        = useStore((s) => s.auth)
  const connected   = useStore((s) => s.connected)
  const addLog      = useStore((s) => s.addLog)

  const [kickingId, setKickingId] = useState(null)

  // FIX: Track the previous session count so we only emit a log entry when it
  // changes. Previously every 10-second poll logged "Hotspot sync: N sessions
  // found" — 360 entries per hour from this one component alone, pushing real
  // errors out of the visible log window and wasting store memory.
  const prevCountRef = useRef(-1)

  const fetchSessions = useCallback(async () => {
    if (!auth) return
    try {
      const data = await getHotspotActive(auth)
      // MikroTik REST API returns single object instead of array for single item
      const list = Array.isArray(data) ? data : (data ? [data] : [])
      setSessions(list)
      if (list.length !== prevCountRef.current) {
        addLog(`Hotspot sessions: ${list.length} active`, 'info')
        prevCountRef.current = list.length
      }
    } catch (e) {
      addLog(`Hotspot sync failed: ${e.message}`, 'err')
      if (e.status === 401) useStore.getState().disconnect()
    }
  }, [auth, setSessions, addLog])

  usePolling(fetchSessions, POLL_MS, connected)

  async function kickUser(id, username) {
    const result = await openModal({
      title: 'Kick User?',
      message: `Are you sure you want to disconnect "${username}" and end their session?`,
      type: 'warning',
      confirmText: 'Kick User',
      confirmDanger: true,
    })

    if (!result.confirmed) return

    setKickingId(id)
    try {
      // Use POST with remove command instead of DELETE for better compatibility
      await mkRequest('/ip/hotspot/active/remove', auth, 'POST', {
        '.id': id,
      })
      addLog(`Session terminated: ${username}`, 'warn')
      toast(`${username} kicked`, 'warn')
      fetchSessions()
    } catch (e) {
      addLog(`Kick error: ${e.message}`, 'err')
      toast(`Kick failed: ${e.message}`, 'err')
    } finally {
      setKickingId(null)
    }
  }

  return (
    <div className="glass card animate-fade-in">
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: '1.5rem', gap: 12 }}>
        <h2 style={{ flex: 1 }}>Live Active Sessions</h2>
        {sessions.length > 0 && (
          <span style={{ fontSize: 12, color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
            {sessions.length} active
          </span>
        )}
        <button
          className="glass"
          style={{ padding: '6px 14px', borderRadius: '8px', fontSize: 12, color: 'var(--text-dim)' }}
          onClick={fetchSessions}
          disabled={!connected}
        >
          ↻ Refresh
        </button>
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--glass-border)', color: 'var(--text-dim)' }}>
              <th style={{ padding: '0 1rem 10px' }}>User</th>
              <th style={{ padding: '0 1rem 10px' }}>IP Address</th>
              <th style={{ padding: '0 1rem 10px' }}>MAC</th>
              <th style={{ padding: '0 1rem 10px' }}>Uptime</th>
              <th style={{ padding: '0 1rem 10px' }}>Downloaded</th>
              <th style={{ padding: '0 1rem 10px', textAlign: 'right' }}></th>
            </tr>
          </thead>
          <tbody>
            {sessions.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-dim)', fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                  {connected ? 'No active hotspot sessions' : 'Connect to router to see sessions'}
                </td>
              </tr>
            ) : (
              sessions.map((s) => (
                <tr key={s['.id']} style={{ borderBottom: '1px solid var(--glass-border)' }}>
                  <td style={{ padding: '1rem', fontWeight: 600 }}>{s.user}</td>
                  <td style={{ padding: '1rem', fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--accent2)' }}>
                    {s.address}
                  </td>
                  <td style={{ padding: '1rem', fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-dim)' }}>
                    {s['mac-address'] ?? '—'}
                  </td>
                  <td style={{ padding: '1rem', color: 'var(--text-dim)', fontSize: 12 }}>
                    {s.uptime ?? '—'}
                  </td>
                  <td style={{ padding: '1rem', color: 'var(--text-dim)', fontSize: 12 }}>
                    {formatBytes(s['bytes-in'])}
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
                      disabled={kickingId === s['.id']}
                      onClick={() => kickUser(s['.id'], s.user)}
                    >
                      {kickingId === s['.id'] ? '…' : 'Kick'}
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
