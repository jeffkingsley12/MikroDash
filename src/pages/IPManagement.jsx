import { useState, useCallback } from 'react'
import { Power, PowerOff } from 'lucide-react'
import useStore from '../store/useStore'
import { getIpAddresses, getDhcpLeases, getDnsSettings, setIpAddressDisabled } from '../api/mikrotik'
import { usePolling } from '../hooks/usePolling'

const TABS = [
  { id: 'addresses', label: 'Addresses' },
  { id: 'dhcp',      label: 'DHCP Leases' },
  { id: 'dns',       label: 'DNS Settings' },
]

export default function IPManagement() {
  const auth      = useStore((s) => s.auth)
  const addLog    = useStore((s) => s.addLog)
  const connected = useStore((s) => s.connected)

  const [activeTab, setActiveTab] = useState('addresses')
  const [data, setData]           = useState({ addresses: [], leases: [], dns: null })
  const [loading, setLoading]     = useState(true)
  const [togglingId, setTogglingId] = useState(null)

  // FIX: Promise.allSettled instead of Promise.all — a single failing endpoint
  // (e.g. /ip/dns returning 403) no longer blows up the entire page.
  const fetchData = useCallback(async () => {
    if (!auth) return
    const [addrResult, leasesResult, dnsResult] = await Promise.allSettled([
      getIpAddresses(auth),
      getDhcpLeases(auth),
      getDnsSettings(auth),
    ])

    const partial = {}
    if (addrResult.status === 'fulfilled')   partial.addresses = addrResult.value ?? []
    else {
      addLog(`IP Addresses error: ${addrResult.reason.message}`, 'error')
      if (addrResult.reason.status === 401) useStore.getState().disconnect()
    }

    if (leasesResult.status === 'fulfilled') partial.leases = leasesResult.value ?? []
    else {
      addLog(`DHCP Leases error: ${leasesResult.reason.message}`, 'error')
      if (leasesResult.reason.status === 401) useStore.getState().disconnect()
    }

    if (dnsResult.status === 'fulfilled')    partial.dns = dnsResult.value
    else {
      addLog(`DNS Settings error: ${dnsResult.reason.message}`, 'error')
      if (dnsResult.reason.status === 401) useStore.getState().disconnect()
    }

    setData((prev) => ({ ...prev, ...partial }))
    setLoading(false)
  }, [auth, addLog])

  usePolling(fetchData, 15_000, connected)

  const handleToggleAddress = async (addr) => {
    const newDisabled = addr.disabled !== 'true'
    setTogglingId(addr['.id'])
    try {
      await setIpAddressDisabled(auth, addr['.id'], newDisabled)
      addLog(`IP ${addr.address} ${newDisabled ? 'disabled' : 'enabled'}.`, 'success')
      fetchData()
    } catch (err) {
      addLog(`Toggle IP address failed: ${err.message}`, 'error')
    } finally {
      setTogglingId(null)
    }
  }

  if (loading) {
    return <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-dim)' }}>Loading IP configurations…</div>
  }

  return (
    <div>
      <div style={{ marginBottom: '2rem' }}>
        <h1 className="text-gradient" style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>IP Management</h1>
        <p style={{ color: 'var(--text-dim)' }}>Configure network addresses, DHCP leases, and DNS.</p>
      </div>

      <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '2rem' }}>
        {TABS.map((tab) => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)} className="glass" style={{
            padding: '9px 20px', borderRadius: 12, fontSize: '0.8rem', fontWeight: 600,
            textTransform: 'uppercase', letterSpacing: '.04em',
            color:      activeTab === tab.id ? 'white'             : 'var(--text-dim)',
            background: activeTab === tab.id ? 'var(--accent)'     : 'transparent',
            border:     activeTab === tab.id ? '1px solid var(--accent)' : '1px solid var(--glass-border)',
          }}>
            {tab.label}
          </button>
        ))}
      </div>

      <div className="glass card animate-fade-in">
        {/* ── Addresses ── */}
        {activeTab === 'addresses' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2>IP Addresses</h2>
              <button className="btn-primary">+ Add New</button>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--glass-border)', color: 'var(--text-dim)' }}>
                    {['Address', 'Network', 'Interface', 'Action'].map((h) => (
                      <th key={h} style={{ padding: '0 1rem 0.875rem' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.addresses.map((addr) => {
                    const isEnabled = addr.disabled !== 'true'
                    return (
                      <tr key={addr['.id']} style={{ borderBottom: '1px solid var(--glass-border)', opacity: isEnabled ? 1 : 0.5 }}>
                        <td style={{ padding: '1rem', fontWeight: 600, fontFamily: 'var(--font-mono)', fontSize: 13 }}>{addr.address}</td>
                        <td style={{ padding: '1rem', fontFamily: 'var(--font-mono)', fontSize: 13, color: 'var(--text-dim)' }}>{addr.network}</td>
                        <td style={{ padding: '1rem' }}>{addr.interface}</td>
                        <td style={{ padding: '1rem', textAlign: 'right' }}>
                          <button
                            onClick={() => handleToggleAddress(addr)}
                            disabled={togglingId === addr['.id']}
                            className="glass"
                            style={{
                              padding: '5px 12px', borderRadius: 8, fontSize: '0.8rem',
                              display: 'inline-flex', alignItems: 'center', gap: 5,
                              color: isEnabled ? 'var(--danger)' : 'var(--success)',
                            }}
                          >
                            {isEnabled ? <PowerOff size={12} /> : <Power size={12} />}
                            {togglingId === addr['.id'] ? '…' : isEnabled ? 'Disable' : 'Enable'}
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* ── DHCP ── */}
        {activeTab === 'dhcp' && (
          <>
            <h2 style={{ marginBottom: '1.5rem' }}>DHCP Leases</h2>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--glass-border)', color: 'var(--text-dim)' }}>
                    {['Address', 'MAC Address', 'Host Name', 'Status'].map((h) => (
                      <th key={h} style={{ padding: '0 1rem 0.875rem' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.leases.map((lease) => (
                    <tr key={lease['.id']} style={{ borderBottom: '1px solid var(--glass-border)' }}>
                      <td style={{ padding: '1rem', fontWeight: 600, fontFamily: 'var(--font-mono)', fontSize: 13 }}>{lease.address}</td>
                      <td style={{ padding: '1rem', fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-dim)' }}>{lease['mac-address']}</td>
                      <td style={{ padding: '1rem' }}>{lease['host-name'] || '—'}</td>
                      <td style={{ padding: '1rem' }}>
                        <span style={{
                          background: lease.status === 'bound' ? 'rgba(34,197,94,0.1)' : 'rgba(255,255,255,0.04)',
                          color:      lease.status === 'bound' ? 'var(--success)'       : 'var(--text-dim)',
                          padding: '3px 10px', borderRadius: 6, fontSize: '0.75rem', fontWeight: 600,
                        }}>{lease.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* ── DNS ── */}
        {activeTab === 'dns' && (
          <>
            <h2 style={{ marginBottom: '1.5rem' }}>DNS Settings</h2>
            {data.dns ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxWidth: 500 }}>
                {[
                  ['Static Servers',        data.dns.servers],
                  ['Dynamic Servers',       data.dns['dynamic-servers']],
                  ['Allow Remote Requests', data.dns['allow-remote-requests']],
                  ['Cache Max TTL',         data.dns['max-cache-ttl']],
                ].map(([label, val]) => (
                  <div key={label} style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    padding: '0.875rem 1rem', background: 'rgba(255,255,255,0.02)', borderRadius: 10,
                  }}>
                    <span style={{ color: 'var(--text-dim)' }}>{label}</span>
                    <span style={{
                      fontWeight: 500,
                      color: val === 'true' ? 'var(--success)' : val === 'false' ? 'var(--danger)' : 'var(--text)',
                      fontFamily: 'var(--font-mono)', fontSize: 13,
                    }}>
                      {val || 'None'}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ color: 'var(--text-dim)' }}>DNS settings unavailable — check permissions.</p>
            )}
          </>
        )}
      </div>
    </div>
  )
}
