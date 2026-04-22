import { useCallback, useState } from 'react'
import { getHotspotBindings, mkRequest } from '../api/mikrotik'
import useStore from '../store/useStore'
import { useToast } from '../hooks/useToast'
import { useModal } from '../hooks/useModal'
import { usePolling } from '../hooks/usePolling'
import { Link, Trash2, Plus, ShieldCheck, ShieldOff } from 'lucide-react'

export default function BindingList() {
  const toast = useToast()
  const { openModal } = useModal()
  const auth = useStore((s) => s.auth)
  const connected = useStore((s) => s.connected)
  const addLog = useStore((s) => s.addLog)

  const [bindings, setBindings] = useState([])
  const [loading, setLoading] = useState(true)

  const fetchBindings = useCallback(async () => {
    if (!auth) return
    try {
      const data = await getHotspotBindings(auth)
      setBindings(Array.isArray(data) ? data : (data ? [data] : []))
    } catch (e) {
      addLog(`Binding fetch error: ${e.message}`, 'err')
    } finally {
      setLoading(false)
    }
  }, [auth, addLog])

  usePolling(fetchBindings, 30_000, connected)

  const deleteBinding = async (binding) => {
    const result = await openModal({
      title: 'Delete IP Binding?',
      message: `Delete binding for ${binding['mac-address'] || binding.address}?`,
      type: 'danger',
      confirmText: 'Delete',
      confirmDanger: true,
    })

    if (!result.confirmed) return

    try {
      await mkRequest(`/ip/hotspot/ip-binding/${encodeURIComponent(binding['.id'])}`, auth, 'DELETE')
      toast('Binding deleted', 'warn')
      fetchBindings()
    } catch (e) {
      toast(`Failed: ${e.message}`, 'err')
    }
  }

  return (
    <div className="glass card animate-fade-in">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: '1.5rem' }}>
        <Link size={20} style={{ color: 'var(--accent)' }} />
        <h2 style={{ flex: 1 }}>IP Bindings (Bypass)</h2>
        <span style={{ fontSize: 12, color: 'var(--text-dim)' }}>{bindings.length} active</span>
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--glass-border)', color: 'var(--text-dim)' }}>
              <th style={{ padding: '0 1rem 10px' }}>MAC Address</th>
              <th style={{ padding: '0 1rem 10px' }}>IP Address</th>
              <th style={{ padding: '0 1rem 10px' }}>Type</th>
              <th style={{ padding: '0 1rem 10px' }}>Comment</th>
              <th style={{ padding: '0 1rem 10px', textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {bindings.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-dim)' }}>
                  No IP bindings configured. Use bindings to bypass the login page for specific devices.
                </td>
              </tr>
            ) : (
              bindings.map((b) => (
                <tr key={b['.id']} style={{ borderBottom: '1px solid var(--glass-border)', opacity: b.disabled === 'true' ? 0.5 : 1 }}>
                  <td style={{ padding: '1rem', fontFamily: 'var(--font-mono)', fontSize: 13 }}>
                    {b['mac-address'] || 'All'}
                  </td>
                  <td style={{ padding: '1rem', fontFamily: 'var(--font-mono)', fontSize: 13, color: 'var(--accent2)' }}>
                    {b.address || 'All'}
                  </td>
                  <td style={{ padding: '1rem' }}>
                    <span style={{ 
                      fontSize: 11, 
                      padding: '2px 8px', 
                      borderRadius: 10,
                      background: b.type === 'bypassed' ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.1)',
                      color: b.type === 'bypassed' ? 'var(--success)' : 'var(--danger)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4
                    }}>
                      {b.type === 'bypassed' ? <ShieldCheck size={12}/> : <ShieldOff size={12}/>}
                      {b.type}
                    </span>
                  </td>
                  <td style={{ padding: '1rem', fontSize: 12, color: 'var(--text-dim)' }}>{b.comment || '—'}</td>
                  <td style={{ padding: '1rem', textAlign: 'right' }}>
                    <button className="btn-icon" onClick={() => deleteBinding(b)} style={{ color: 'var(--danger)' }}>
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
