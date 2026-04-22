import { useState, useCallback } from 'react'
import useStore from '../store/useStore'
import { getFirewallFilterRules, getFirewallNatRules, setFirewallFilterDisabled } from '../api/mikrotik'
import { usePolling } from '../hooks/usePolling'

const ACTION_COLOR = {
  accept: 'var(--success)',
  drop:   'var(--danger)',
  reject: '#f59e0b',
}

export default function Firewall() {
  const auth      = useStore((s) => s.auth)
  const addLog    = useStore((s) => s.addLog)
  const connected = useStore((s) => s.connected)

  const [activeTab, setActiveTab]   = useState('filter')
  const [rules, setRules]           = useState({ filter: [], nat: [] })
  const [loading, setLoading]       = useState(true)
  const [togglingId, setTogglingId] = useState(null)

  // FIX: replaced imperative useEffect+useCallback with usePolling hook
  const fetchRules = useCallback(async () => {
    if (!auth) return
    try {
      // FIX: Promise.allSettled — NAT fetch failure no longer hides filter rules
      const [filterResult, natResult] = await Promise.allSettled([
        getFirewallFilterRules(auth),
        getFirewallNatRules(auth),
      ])
      setRules({
        filter: filterResult.status === 'fulfilled' ? (filterResult.value ?? []) : [],
        nat:    natResult.status   === 'fulfilled' ? (natResult.value   ?? []) : [],
      })
      if (filterResult.status === 'rejected') {
        addLog(`Firewall filter error: ${filterResult.reason.message}`, 'error')
        if (filterResult.reason.status === 401) useStore.getState().disconnect()
      }
      if (natResult.status   === 'rejected') {
        addLog(`Firewall NAT error: ${natResult.reason.message}`, 'error')
        if (natResult.reason.status === 401) useStore.getState().disconnect()
      }
    } finally {
      setLoading(false)
    }
  }, [auth, addLog])

  usePolling(fetchRules, 20_000, connected)

  const handleToggleRule = async (rule) => {
    if (activeTab !== 'filter') {
      addLog('Toggling NAT rules not yet implemented.', 'warning')
      return
    }
    // disabled is a string "true" or "false" from RouterOS REST API
    // "false" means currently enabled → we want to disable it
    const newDisabled = rule.disabled !== 'true'
    setTogglingId(rule['.id'])
    try {
      await setFirewallFilterDisabled(auth, rule['.id'], newDisabled)
      addLog(`Rule ${rule['.id']} ${newDisabled ? 'disabled' : 'enabled'}.`, 'success')
      fetchRules()
    } catch (err) {
      addLog(`Toggle rule failed: ${err.message}`, 'error')
    } finally {
      setTogglingId(null)
    }
  }

  const currentRules = activeTab === 'filter' ? rules.filter : rules.nat

  if (loading) {
    return <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-dim)' }}>Loading firewall rules…</div>
  }

  return (
    <div>
      <div style={{ marginBottom: '2rem' }}>
        <h1 className="text-gradient" style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>Firewall &amp; Security</h1>
        <p style={{ color: 'var(--text-dim)' }}>Manage filter rules and NAT entries.</p>
      </div>

      <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '2rem' }}>
        {['filter', 'nat'].map((tab) => (
          <button key={tab} onClick={() => setActiveTab(tab)} className="glass" style={{
            padding: '9px 20px', borderRadius: 12, fontSize: '0.8rem', fontWeight: 600,
            textTransform: 'uppercase', letterSpacing: '.04em',
            color:      activeTab === tab ? 'white'         : 'var(--text-dim)',
            background: activeTab === tab ? 'var(--accent)' : 'transparent',
            border:     activeTab === tab ? '1px solid var(--accent)' : '1px solid var(--glass-border)',
          }}>
            {tab}
          </button>
        ))}
      </div>

      <div className="glass card animate-fade-in">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          {/* FIX: was 'Firewall filter' with capital — made consistent */}
          <h2 style={{ textTransform: 'capitalize' }}>Firewall {activeTab} Rules</h2>
          <button className="btn-primary">+ Add Rule</button>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--glass-border)', color: 'var(--text-dim)' }}>
                {/* FIX: original had two "Action" column headers. Renamed first to "Rule Action". */}
                <th style={{ padding: '0 1rem 0.875rem', width: 40 }}>#</th>
                <th style={{ padding: '0 1rem 0.875rem' }}>Rule Action</th>
                <th style={{ padding: '0 1rem 0.875rem' }}>Chain</th>
                <th style={{ padding: '0 1rem 0.875rem' }}>Src. Address</th>
                <th style={{ padding: '0 1rem 0.875rem' }}>Dst. Address</th>
                <th style={{ padding: '0 1rem 0.875rem' }}>Protocol</th>
                <th style={{ padding: '0 1rem 0.875rem', textAlign: 'right' }}>Control</th>
              </tr>
            </thead>
            <tbody>
              {currentRules.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-dim)', fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                    No {activeTab} rules found
                  </td>
                </tr>
              )}
              {currentRules.map((rule, idx) => {
                const isEnabled = rule.disabled !== 'true'
                return (
                  <tr key={rule['.id']} style={{
                    borderBottom: '1px solid var(--glass-border)',
                    opacity: isEnabled ? 1 : 0.45,
                  }}>
                    <td style={{ padding: '1rem', color: 'var(--text-dim)', fontFamily: 'var(--font-mono)', fontSize: 12 }}>{idx}</td>
                    <td style={{ padding: '1rem' }}>
                      <span style={{
                        color:      ACTION_COLOR[rule.action] ?? 'var(--accent)',
                        fontWeight: 700,
                        textTransform: 'capitalize',
                        fontFamily: 'var(--font-mono)',
                        fontSize: 13,
                      }}>
                        {rule.action}
                      </span>
                    </td>
                    <td style={{ padding: '1rem', fontFamily: 'var(--font-mono)', fontSize: 12 }}>{rule.chain}</td>
                    <td style={{ padding: '1rem', color: 'var(--text-dim)', fontSize: 13 }}>{rule['src-address'] || '(any)'}</td>
                    <td style={{ padding: '1rem', color: 'var(--text-dim)', fontSize: 13 }}>{rule['dst-address'] || '(any)'}</td>
                    <td style={{ padding: '1rem', color: 'var(--text-dim)', fontSize: 13 }}>{rule.protocol || '(any)'}</td>
                    <td style={{ padding: '1rem', textAlign: 'right' }}>
                      <button
                        onClick={() => handleToggleRule(rule)}
                        disabled={togglingId === rule['.id'] || activeTab === 'nat'}
                        className="glass"
                        style={{
                          padding: '5px 12px', borderRadius: 8, fontSize: '0.8rem',
                          color: isEnabled ? 'var(--danger)' : 'var(--success)',
                          opacity: (togglingId === rule['.id'] || activeTab === 'nat') ? 0.5 : 1,
                        }}
                      >
                        {togglingId === rule['.id'] ? '…' : isEnabled ? 'Disable' : 'Enable'}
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
