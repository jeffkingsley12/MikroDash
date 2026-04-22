import { useCallback, useState } from 'react'
import { mkRequest } from '../api/mikrotik'
import useStore from '../store/useStore'
import { useToast } from '../hooks/useToast'
import { useModal } from '../hooks/useModal'
import { usePolling } from '../hooks/usePolling'
import { Globe, Shield, Plus, Trash2 } from 'lucide-react'

export default function WalledGardenList() {
  const toast = useToast()
  const { openModal } = useModal()
  const auth = useStore((s) => s.auth)
  const connected = useStore((s) => s.connected)
  const addLog = useStore((s) => s.addLog)

  const [rules, setRules] = useState([])
  const [loading, setLoading] = useState(true)
  const [deletingId, setDeletingId] = useState(null)
  const [showAdd, setShowAdd] = useState(false)
  const [newDstHost, setNewDstHost] = useState('')

  const fetchRules = useCallback(async () => {
    if (!auth) return
    try {
      const data = await mkRequest('/ip/hotspot/walled-garden', auth)
      const list = Array.isArray(data) ? data : (data ? [data] : [])
      setRules(list)
      addLog(`Walled garden: ${list.length} rules found`, 'info')
    } catch (e) {
      addLog(`Walled garden fetch error: ${e.message}`, 'err')
      if (e.status === 401) useStore.getState().disconnect()
    } finally {
      setLoading(false)
    }
  }, [auth, addLog])

  usePolling(fetchRules, 30_000, connected)

  async function addRule(e) {
    e.preventDefault()
    if (!newDstHost.trim()) return

    try {
      await mkRequest('/ip/hotspot/walled-garden', auth, 'POST', {
        'dst-host': newDstHost.trim(),
      })
      addLog(`Walled garden rule added: ${newDstHost}`, 'ok')
      toast(`Added ${newDstHost} to walled garden`, 'ok')
      setNewDstHost('')
      setShowAdd(false)
      fetchRules()
    } catch (e) {
      addLog(`Add rule error: ${e.message}`, 'err')
      toast(`Failed to add rule: ${e.message}`, 'err')
    }
  }

  async function deleteRule(id, dstHost) {
    const result = await openModal({
      title: 'Delete Rule?',
      message: `Remove "${dstHost}" from walled garden?`,
      type: 'danger',
      confirmText: 'Delete',
      confirmDanger: true,
    })

    if (!result.confirmed) return

    setDeletingId(id)
    try {
      await mkRequest('/ip/hotspot/walled-garden/remove', auth, 'POST', {
        '.id': id,
      })
      addLog(`Walled garden rule deleted: ${dstHost}`, 'warn')
      toast(`Deleted ${dstHost}`, 'ok')
      fetchRules()
    } catch (e) {
      addLog(`Delete rule error: ${e.message}`, 'err')
      toast(`Delete failed: ${e.message}`, 'err')
    } finally {
      setDeletingId(null)
    }
  }

  if (loading && rules.length === 0) {
    return <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-dim)' }}>Loading walled garden…</div>
  }

  return (
    <div className="glass card animate-fade-in">
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: '1.5rem', gap: 12 }}>
        <div style={{ 
          background: 'rgba(59, 130, 246, 0.1)', 
          padding: '8px', borderRadius: '10px', color: 'var(--accent2)' 
        }}>
          <Globe size={20} />
        </div>
        <h2 style={{ flex: 1 }}>Walled Garden</h2>
        <button
          className="btn-primary"
          onClick={() => setShowAdd(!showAdd)}
          style={{ padding: '6px 12px', fontSize: 12 }}
        >
          <Plus size={14} />
          Add Rule
        </button>
      </div>

      {showAdd && (
        <form onSubmit={addRule} style={{ marginBottom: '1.5rem', padding: '1rem', background: 'rgba(0,0,0,0.2)', borderRadius: 12 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="text"
              className="input"
              placeholder="*.example.com or 192.168.1.0/24"
              value={newDstHost}
              onChange={(e) => setNewDstHost(e.target.value)}
              style={{ flex: 1 }}
            />
            <button type="submit" className="btn-primary" disabled={!newDstHost.trim()}>
              Add
            </button>
          </div>
          <p style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 8 }}>
            Use wildcards like *.google.com or IP ranges like 192.168.0.0/24
          </p>
        </form>
      )}

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--glass-border)', color: 'var(--text-dim)' }}>
              <th style={{ padding: '0 1rem 10px' }}>Destination</th>
              <th style={{ padding: '0 1rem 10px' }}>Method</th>
              <th style={{ padding: '0 1rem 10px', textAlign: 'right' }}></th>
            </tr>
          </thead>
          <tbody>
            {rules.length === 0 ? (
              <tr>
                <td colSpan={3} style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-dim)', fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                  {connected ? 'No walled garden rules' : 'Connect to router to see rules'}
                </td>
              </tr>
            ) : (
              rules.map((r) => (
                <tr key={r['.id']} style={{ borderBottom: '1px solid var(--glass-border)' }}>
                  <td style={{ padding: '1rem', fontWeight: 500 }}>{r['dst-host']}</td>
                  <td style={{ padding: '1rem', color: 'var(--text-dim)', fontSize: 12 }}>
                    {r['action'] ?? 'allow'}
                  </td>
                  <td style={{ padding: '1rem', textAlign: 'right' }}>
                    <button
                      className="btn-danger"
                      disabled={deletingId === r['.id']}
                      onClick={() => deleteRule(r['.id'], r['dst-host'])}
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
