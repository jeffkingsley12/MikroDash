import { useCallback, useEffect, useState } from 'react'
import VoucherPanel from '../components/VoucherPanel'
import SessionsTable from '../components/SessionsTable'
import HotspotUserList from '../components/HotspotUserList'
import ProfileManager from '../components/ProfileManager'
import CookieManager from '../components/CookieManager'
import UserStats from '../components/UserStats'
import useStore from '../store/useStore'
import { getHotspotUsers } from '../api/mikrotik'

import HostList from '../components/HostList'

import BindingList from '../components/BindingList'

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'vouchers', label: 'Vouchers & Users' },
  { id: 'sessions', label: 'Live Sessions' },
  { id: 'hosts',    label: 'Connected Hosts' },
  { id: 'bindings', label: 'IP Bindings' },
  { id: 'profiles', label: 'Profiles' },
  { id: 'cookies',  label: 'Cookies' },
]

export default function Hotspot() {
  const [activeTab, setActiveTab] = useState('overview')
  const [users, setUsers] = useState([])
  const auth = useStore((s) => s.auth)
  const connected = useStore((s) => s.connected)
  const addLog = useStore((s) => s.addLog)
  const sessions = useStore((s) => s.sessions)

  const fetchUsers = useCallback(async () => {
    if (!auth) return
    try {
      const data = await getHotspotUsers(auth)
      setUsers(Array.isArray(data) ? data : (data ? [data] : []))
    } catch (e) {
      // FIX: The previous catch block had a comment "Error handled by other
      // components" — but no component was handling this error. Any failure
      // (auth expiry, network drop, 400 from wrong firmware) was completely
      // invisible: users stayed [], UserStats showed zeroes, and no log entry
      // explained why. Log it so the operator can diagnose the problem.
      addLog(`Hotspot users fetch failed: ${e.message}`, 'err')
      if (e.status === 401) useStore.getState().disconnect()
    }
  }, [auth, addLog])

  useEffect(() => {
    if (connected) fetchUsers()
  }, [connected, fetchUsers])

  return (
    <div>
      <div style={{ marginBottom: '2rem' }}>
        <h1 className="text-gradient" style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>
          Hotspot Management
        </h1>
        <p style={{ color: 'var(--text-dim)' }}>
          Complete WiFi hotspot management — vouchers, sessions, profiles, and analytics.
        </p>
      </div>

      {/* Tab Navigation */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '2rem', flexWrap: 'wrap' }}>
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className="glass"
            style={{
              padding: '10px 20px',
              borderRadius: 10,
              fontSize: '0.85rem',
              fontWeight: 600,
              color: activeTab === tab.id ? 'white' : 'var(--text-dim)',
              background: activeTab === tab.id ? 'var(--accent)' : 'transparent',
              border: activeTab === tab.id ? '1px solid var(--accent)' : '1px solid var(--glass-border)',
              transition: 'all 0.2s',
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="animate-fade-in">
        {activeTab === 'overview' && (
          <div style={{ display: 'grid', gap: '2rem' }}>
            <UserStats users={users} sessions={sessions} />
          </div>
        )}

        {activeTab === 'vouchers' && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'clamp(320px, 35%, 420px) 1fr',
              gap: '2rem',
              alignItems: 'start',
            }}
          >
            <VoucherPanel />
            <HotspotUserList />
          </div>
        )}

        {activeTab === 'sessions' && <SessionsTable />}

        {activeTab === 'hosts' && <HostList />}

        {activeTab === 'bindings' && <BindingList />}

        {activeTab === 'profiles' && <ProfileManager />}

        {activeTab === 'cookies' && <CookieManager />}
      </div>
    </div>
  )
}
