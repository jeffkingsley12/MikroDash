import { useEffect, useRef, useState } from 'react'
import { Activity, Cpu, HardDrive, MemoryStick } from 'lucide-react'
import useStore from '../store/useStore'
import { getSystemResources, formatBytes } from '../api/mikrotik'

const StatCard = ({ title, value, icon: Icon, color }) => (
  <div className="glass card animate-fade-in" style={{ flex: 1, minWidth: 200 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
      <div>
        <p style={{ color: 'var(--text-dim)', fontSize: '0.875rem', fontWeight: 500 }}>{title}</p>
        <h3 style={{ fontSize: '1.75rem', marginTop: '0.5rem', letterSpacing: '-0.02em' }}>{value}</h3>
      </div>
      <div style={{
        background: `rgba(${color}, 0.1)`,
        padding: 12, borderRadius: 12,
        color: `rgb(${color})`,
      }}>
        <Icon size={24} />
      </div>
    </div>
  </div>
)

export default function Dashboard() {
  const auth    = useStore((s) => s.auth)
  // FIX: Use a ref for addLog so it never appears in useEffect deps,
  // preventing a potential infinite-loop if the store reference changes.
  const addLogRef = useRef(useStore.getState().addLog)

  const [resources, setResources] = useState(null)
  const [loading, setLoading]     = useState(true)

  useEffect(() => {
    if (!auth) return

    let cancelled = false

    // FIX: Call immediately then set interval — no cold-start delay.
    const fetchResources = async () => {
      try {
        const data = await getSystemResources(auth)
        if (!cancelled) setResources(data)
      } catch (err) {
        if (!cancelled) {
          addLogRef.current(`Dashboard Error: ${err.message}`, 'error')
          if (err.status === 401) {
            useStore.getState().disconnect()
          }
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    fetchResources()
    const timer = setInterval(fetchResources, 5_000)

    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [auth]) // addLog intentionally excluded via ref — it's stable

  if (loading) {
    return (
      <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-dim)' }}>
        Loading system resources…
      </div>
    )
  }

  return (
    <div>
      <div style={{ marginBottom: '2rem' }}>
        <h1 className="text-gradient" style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>
          System Dashboard
        </h1>
        <p style={{ color: 'var(--text-dim)' }}>
          Real-time overview of your {resources?.['board-name'] || 'MikroTik'} router.
        </p>
      </div>

      <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', marginBottom: '2rem' }}>
        <StatCard title="CPU Usage"  value={`${resources?.['cpu-load'] ?? 0}%`}                icon={Cpu}        color="79, 70, 229" />
        <StatCard title="Memory"     value={`${formatBytes(resources?.['free-memory'])} free`}  icon={MemoryStick}color="34, 197, 94" />
        <StatCard title="Disk Space" value={`${formatBytes(resources?.['free-hdd-space'])} free`}icon={HardDrive}  color="245, 158, 11" />
        <StatCard title="Uptime"     value={resources?.uptime || 'N/A'}                        icon={Activity}   color="239, 68, 68" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1.5rem' }}>
        <div className="glass card">
          <h2 style={{ marginBottom: '1.5rem' }}>Router Info</h2>
          <dl style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {[
              ['Board Name',    resources?.['board-name']],
              ['Architecture',  resources?.['architecture-name']],
              ['RouterOS',      resources?.version],
              ['CPU',           resources?.cpu && resources?.['cpu-frequency']
                ? `${resources.cpu} @ ${resources['cpu-frequency']} MHz` : '—'],
            ].map(([label, val]) => (
              <div key={label} style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
                <dt style={{ color: 'var(--text-dim)' }}>{label}</dt>
                <dd style={{ fontWeight: 500, fontFamily: 'var(--font-mono)', fontSize: 13 }}>{val ?? '—'}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="glass card">
          <h2 style={{ marginBottom: '1.5rem' }}>Health & Status</h2>
          <dl style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {[
              ['Build Time',        resources?.['build-time']],
              ['Factory Software',  resources?.['factory-software']],
              ['Total Memory',      formatBytes(resources?.['total-memory'])],
              ['Total HDD',         formatBytes(resources?.['total-hdd-space'])],
            ].map(([label, val]) => (
              <div key={label} style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
                <dt style={{ color: 'var(--text-dim)' }}>{label}</dt>
                <dd style={{ fontWeight: 500, fontFamily: 'var(--font-mono)', fontSize: 13 }}>{val ?? '—'}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  )
}
