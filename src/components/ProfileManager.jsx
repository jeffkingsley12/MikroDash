import { useCallback, useState } from 'react'
import {
  getHotspotProfiles,
  createHotspotProfile,
  updateHotspotProfile,
  deleteHotspotProfile,
} from '../api/mikrotik'
import useStore from '../store/useStore'
import { useToast } from '../hooks/useToast'
import { useModal } from '../hooks/useModal'
import { usePolling } from '../hooks/usePolling'
import { Plus, Edit2, Trash2, Gauge, Clock, Package } from 'lucide-react'

const RATE_OPTIONS = [
  { value: '', label: 'Unlimited' },
  { value: '1M', label: '1 Mbps' },
  { value: '2M', label: '2 Mbps' },
  { value: '5M', label: '5 Mbps' },
  { value: '10M', label: '10 Mbps' },
  { value: '20M', label: '20 Mbps' },
  { value: '50M', label: '50 Mbps' },
  { value: '100M', label: '100 Mbps' },
]

const TIME_OPTIONS = [
  { value: '', label: 'No Limit' },
  { value: '1h', label: '1 Hour' },
  { value: '4h', label: '4 Hours' },
  { value: '8h', label: '8 Hours' },
  { value: '1d', label: '1 Day' },
  { value: '3d', label: '3 Days' },
  { value: '7d', label: '1 Week' },
  { value: '30d', label: '30 Days' },
]

export default function ProfileManager() {
  const toast = useToast()
  const { openModal } = useModal()
  const auth = useStore((s) => s.auth)
  const connected = useStore((s) => s.connected)
  const addLog = useStore((s) => s.addLog)

  const [profiles, setProfiles] = useState([])
  const [loading, setLoading] = useState(true)
  const [editingId, setEditingId] = useState(null)

  const fetchProfiles = useCallback(async () => {
    if (!auth) return
    try {
      const data = await getHotspotProfiles(auth)
      setProfiles(Array.isArray(data) ? data : (data ? [data] : []))
    } catch (e) {
      addLog(`Profile fetch error: ${e.message}`, 'err')
      if (e.status === 401) useStore.getState().disconnect()
    } finally {
      setLoading(false)
    }
  }, [auth, addLog])

  usePolling(fetchProfiles, 30_000, connected)

  const handleCreate = async () => {
    const result = await openModal({
      title: 'Create Hotspot Profile',
      type: 'info',
      confirmText: 'Create Profile',
      inputs: [
        { name: 'name', label: 'Profile Name', type: 'text', required: true, placeholder: 'e.g., Premium-5Mbps' },
        { name: 'sharedUsers', label: 'Shared Users', type: 'number', defaultValue: '1', min: 1, max: 100 },
        { name: 'rateLimit', label: 'Rate Limit (RX/TX)', type: 'select', options: RATE_OPTIONS },
        { name: 'sessionTimeout', label: 'Session Timeout', type: 'select', options: TIME_OPTIONS },
        { name: 'idleTimeout', label: 'Idle Timeout', type: 'select', options: [{ value: '', label: 'None' }, ...TIME_OPTIONS.slice(1)] },
        { name: 'keepaliveTimeout', label: 'Keepalive Timeout', type: 'select', options: [{ value: '', label: 'None' }, ...TIME_OPTIONS.slice(1)] },
        { name: 'statusAutorefresh', label: 'Status Page Refresh (sec)', type: 'number', defaultValue: '', min: 1, max: 3600, placeholder: 'Disabled' },
        { name: 'comment', label: 'Comment', type: 'text', placeholder: 'Optional description' },
      ],
    })

    if (!result.confirmed) return

    const { data } = result
    const payload = {
      name: data.name,
      'shared-users': data.sharedUsers,
    }

    if (data.rateLimit) payload['rate-limit'] = `${data.rateLimit}/${data.rateLimit}`
    if (data.sessionTimeout) payload['session-timeout'] = data.sessionTimeout
    if (data.idleTimeout) payload['idle-timeout'] = data.idleTimeout
    if (data.keepaliveTimeout) payload['keepalive-timeout'] = data.keepaliveTimeout
    if (data.statusAutorefresh) payload['status-autorefresh'] = data.statusAutorefresh
    if (data.comment) payload.comment = data.comment

    try {
      await createHotspotProfile(auth, payload)
      addLog(`Profile created: ${data.name}`, 'ok')
      toast(`Profile "${data.name}" created`, 'ok')
      fetchProfiles()
    } catch (e) {
      addLog(`Create profile failed: ${e.message}`, 'err')
      toast(`Failed to create profile: ${e.message}`, 'err')
    }
  }

  const handleEdit = async (profile) => {
    const parseRate = (rl) => {
      if (!rl) return ''
      const match = rl.match(/^(\d+M)/)
      return match ? match[1] : ''
    }

    const result = await openModal({
      title: `Edit Profile: ${profile.name}`,
      type: 'info',
      confirmText: 'Save Changes',
      inputs: [
        { name: 'sharedUsers', label: 'Shared Users', type: 'number', defaultValue: profile['shared-users'] || '1', min: 1, max: 100 },
        { name: 'rateLimit', label: 'Rate Limit (RX/TX)', type: 'select', options: RATE_OPTIONS, defaultValue: parseRate(profile['rate-limit']) },
        { name: 'sessionTimeout', label: 'Session Timeout', type: 'select', options: TIME_OPTIONS, defaultValue: profile['session-timeout'] || '' },
        { name: 'comment', label: 'Comment', type: 'text', defaultValue: profile.comment || '' },
      ],
    })

    if (!result.confirmed) return

    const { data } = result
    const payload = {
      'shared-users': data.sharedUsers,
    }

    // FIX: Use empty string '' to clear RouterOS fields, not '0'.
    // RouterOS REST API interprets '0' as a literal 0-bps rate limit (which
    // blocks all traffic) or a 0-second session timeout (which immediately
    // disconnects every user on that profile). An empty string signals to
    // RouterOS "remove this constraint", which is the correct semantics for
    // "Unlimited" / "No Limit" selections in the UI.
    if (data.rateLimit) {
      payload['rate-limit'] = `${data.rateLimit}/${data.rateLimit}`
    } else {
      payload['rate-limit'] = ''
    }

    if (data.sessionTimeout) {
      payload['session-timeout'] = data.sessionTimeout
    } else {
      payload['session-timeout'] = ''
    }

    if (data.comment) payload.comment = data.comment

    setEditingId(profile['.id'])
    try {
      await updateHotspotProfile(auth, profile['.id'], payload)
      addLog(`Profile updated: ${profile.name}`, 'ok')
      toast(`Profile "${profile.name}" updated`, 'ok')
      fetchProfiles()
    } catch (e) {
      addLog(`Update profile failed: ${e.message}`, 'err')
      toast(`Failed to update profile: ${e.message}`, 'err')
    } finally {
      setEditingId(null)
    }
  }

  const handleDelete = async (profile) => {
    const result = await openModal({
      title: 'Delete Profile?',
      message: `Are you sure you want to delete the profile "${profile.name}"? Users assigned to this profile will be affected.`,
      type: 'danger',
      confirmText: 'Delete',
      confirmDanger: true,
    })

    if (!result.confirmed) return

    try {
      await deleteHotspotProfile(auth, profile['.id'])
      addLog(`Profile deleted: ${profile.name}`, 'warn')
      toast(`Profile "${profile.name}" deleted`, 'warn')
      fetchProfiles()
    } catch (e) {
      addLog(`Delete profile failed: ${e.message}`, 'err')
      toast(`Failed to delete profile: ${e.message}`, 'err')
    }
  }

  const formatRateLimit = (rl) => {
    if (!rl || rl === '0') return 'Unlimited'
    const parts = rl.split('/')
    return parts[0] === parts[1] ? parts[0] : rl
  }

  if (loading && profiles.length === 0) {
    return (
      <div className="glass card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: '1.5rem' }}>
          <Package size={20} style={{ color: 'var(--accent)' }} />
          <h2>Hotspot Profiles</h2>
        </div>
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-dim)' }}>
          Loading profiles…
        </div>
      </div>
    )
  }

  return (
    <div className="glass card animate-fade-in">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Package size={20} style={{ color: 'var(--accent)' }} />
          <h2>Hotspot Profiles</h2>
        </div>
        <button className="btn-primary" onClick={handleCreate} disabled={!connected}>
          <Plus size={16} />
          New Profile
        </button>
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--glass-border)', color: 'var(--text-dim)' }}>
              <th style={{ padding: '0 1rem 10px' }}>Profile Name</th>
              <th style={{ padding: '0 1rem 10px' }}>Shared Users</th>
              <th style={{ padding: '0 1rem 10px' }}>Rate Limit</th>
              <th style={{ padding: '0 1rem 10px' }}>Session Timeout</th>
              <th style={{ padding: '0 1rem 10px' }}>Comment</th>
              <th style={{ padding: '0 1rem 10px', textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {profiles.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-dim)' }}>
                  No profiles found. Create your first hotspot profile to get started.
                </td>
              </tr>
            ) : (
              profiles.map((p) => (
                <tr key={p['.id']} style={{ borderBottom: '1px solid var(--glass-border)' }}>
                  <td style={{ padding: '1rem', fontWeight: 600 }}>{p.name}</td>
                  <td style={{ padding: '1rem' }}>{p['shared-users'] || '1'}</td>
                  <td style={{ padding: '1rem' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--accent2)' }}>
                      <Gauge size={14} />
                      {formatRateLimit(p['rate-limit'])}
                    </span>
                  </td>
                  <td style={{ padding: '1rem' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Clock size={14} />
                      {p['session-timeout'] || 'Unlimited'}
                    </span>
                  </td>
                  <td style={{ padding: '1rem', color: 'var(--text-dim)', fontSize: 12 }}>
                    {p.comment || '—'}
                  </td>
                  <td style={{ padding: '1rem', textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                      <button
                        className="btn-icon"
                        onClick={() => handleEdit(p)}
                        disabled={editingId === p['.id']}
                        title="Edit profile"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        className="btn-icon"
                        onClick={() => handleDelete(p)}
                        disabled={editingId === p['.id'] || p.name === 'default'}
                        title={p.name === 'default' ? 'Cannot delete default profile' : 'Delete profile'}
                        style={p.name === 'default' ? { opacity: 0.3, cursor: 'not-allowed' } : { color: 'var(--danger)' }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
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
