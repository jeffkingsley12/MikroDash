import { useState, useCallback } from 'react'
import useStore from '../store/useStore'
import { getSystemResources, getSystemRouterboard, rebootRouter, formatBytes } from '../api/mikrotik'
import { usePolling } from '../hooks/usePolling'
import { useModal } from '../hooks/useModal'
import { 
  Activity, Cpu, HardDrive, MemoryStick, 
  RefreshCw, Shield, Zap, Box 
} from 'lucide-react'

export default function System() {
  const auth      = useStore((s) => s.auth)
  const addLog    = useStore((s) => s.addLog)
  const connected = useStore((s) => s.connected)
  // FIX: use the app's modal system instead of window.confirm
  const { openModal } = useModal()

  const [resources, setResources]     = useState(null)
  const [routerboard, setRouterboard] = useState(null)
  const [loading, setLoading]         = useState(true)
  const [rebooting, setRebooting]     = useState(false)

  // FIX: Changed Promise.all → Promise.allSettled.
  // getSystemRouterboard returns HTTP 403 on many RouterOS builds where
  // /system/routerboard requires elevated privilege. With Promise.all that
  // single failure threw, resources stayed null, and the page was stuck in
  // the loading spinner forever — even though CPU/memory data was available.
  // Now each endpoint is handled independently: whichever subset succeeds
  // is rendered; failures are logged but don't block the rest of the page.
  const fetchSystemData = useCallback(async () => {
    if (!auth) return
    const [resResult, rbResult] = await Promise.allSettled([
      getSystemResources(auth),
      getSystemRouterboard(auth),
    ])

    if (resResult.status === 'fulfilled') {
      setResources(resResult.value)
    } else {
      addLog(`System resources error: ${resResult.reason.message}`, 'error')
      if (resResult.reason.status === 401) useStore.getState().disconnect()
    }

    if (rbResult.status === 'fulfilled') {
      setRouterboard(rbResult.value)
    } else {
      // Routerboard endpoint is optional — 403 is common; don't log as error
      if (rbResult.reason.status !== 403) {
        addLog(`Routerboard error: ${rbResult.reason.message}`, 'warning')
      }
    }

    setLoading(false)
  }, [auth, addLog])

  usePolling(fetchSystemData, 10_000, connected)

  const handleReboot = async () => {
    // FIX: Replace window.confirm (blocks main thread, inconsistent UX) with
    // the app's own modal hook — same look and feel as every other dialog.
    const result = await openModal({
      title: 'Reboot Router?',
      message: 'The router will be unreachable for 30–90 seconds. All active hotspot sessions will be terminated.',
      type: 'danger',
      confirmText: 'Reboot Now',
      confirmDanger: true,
    })
    if (!result?.confirmed) return

    setRebooting(true)
    try {
      await rebootRouter(auth)
      addLog('Reboot command sent successfully', 'success')
      // FIX: After a successful reboot the router is immediately unreachable.
      // Without disconnect(), every polling hook continues firing, producing a
      // flood of HTTP errors and stale data displayed indefinitely.
      // Disconnecting moves the app back to the login screen and halts polling.
      useStore.getState().disconnect()
    } catch (err) {
      addLog(`Reboot failed: ${err.message}`, 'error')
      setRebooting(false)
    }
    // Note: setRebooting(false) is intentionally omitted on the success path —
    // disconnect() navigates away, so there's no component to update.
  }

  if (loading) {
    return <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-dim)' }}>Loading system details…</div>
  }

  return (
    <div className="animate-fade-in">
      <div style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h1 className="text-gradient" style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>System Resources</h1>
          <p style={{ color: 'var(--text-dim)' }}>Device health, hardware details, and power management.</p>
        </div>
        <button 
          className="btn-primary" 
          style={{ background: 'var(--danger)', boxShadow: '0 0 15px rgba(239, 68, 68, 0.3)' }}
          onClick={handleReboot}
          disabled={rebooting}
        >
          <RefreshCw size={18} className={rebooting ? 'spinner' : ''} />
          {rebooting ? 'Rebooting...' : 'Reboot Router'}
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem' }}>
        {/* Hardware Info */}
        <div className="glass card">
          <div className="card-title"><Box size={14} /> Hardware Information</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <DetailItem label="Board Name" value={resources?.['board-name']} />
            <DetailItem label="Model" value={routerboard?.model} />
            <DetailItem label="Architecture" value={resources?.['architecture-name']} />
            <DetailItem label="Serial Number" value={routerboard?.['serial-number']} />
            <DetailItem label="Firmware" value={routerboard?.['current-firmware']} />
          </div>
        </div>

        {/* System Load */}
        <div className="glass card">
          <div className="card-title"><Activity size={14} /> Performance & Load</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <DetailItem label="CPU Load" value={`${resources?.['cpu-load'] ?? 0}%`} />
            <DetailItem label="Uptime" value={resources?.uptime} />
            <DetailItem label="CPU Frequency" value={resources?.['cpu-frequency'] ? `${resources['cpu-frequency']} MHz` : undefined} />
            <DetailItem label="CPU Count" value={resources?.['cpu-count']} />
          </div>
        </div>

        {/* Memory & Storage */}
        <div className="glass card">
          <div className="card-title"><Zap size={14} /> Memory & Storage</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <DetailItem label="Free Memory" value={formatBytes(resources?.['free-memory'])} />
            <DetailItem label="Total Memory" value={formatBytes(resources?.['total-memory'])} />
            <DetailItem label="Free Disk" value={formatBytes(resources?.['free-hdd-space'])} />
            <DetailItem label="Total Disk" value={formatBytes(resources?.['total-hdd-space'])} />
          </div>
        </div>
      </div>

      {/* OS Details */}
      <div className="glass card" style={{ marginTop: '1.5rem' }}>
        <div className="card-title"><Shield size={14} /> Operating System</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem' }}>
          <DetailItem label="RouterOS Version" value={resources?.version} />
          <DetailItem label="Build Time" value={resources?.['build-time']} />
          <DetailItem label="Factory Software" value={resources?.['factory-software']} />
        </div>
      </div>
    </div>
  )
}

function DetailItem({ label, value }) {
  // FIX: Use `?? '—'` instead of `|| '—'`.
  // The previous `value || '—'` coerced any falsy value — including the number
  // 0 (valid for CPU load, MHz, etc.) — to the dash placeholder, hiding real data.
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <span style={{ color: 'var(--text-dim)', fontSize: '0.85rem' }}>{label}</span>
      <span style={{ fontWeight: 600, fontFamily: 'var(--font-mono)', fontSize: '0.85rem' }}>{value ?? '—'}</span>
    </div>
  )
}
