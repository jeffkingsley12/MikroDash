import { useCallback, useState, useMemo } from 'react'
import { mkRequest } from '../api/mikrotik'
import useStore from '../store/useStore'
import { useToast } from '../hooks/useToast'
import { useModal } from '../hooks/useModal'
import { usePolling } from '../hooks/usePolling'
import { exportUsersToCSV } from '../utils/csvExport'
import { Users, Trash2, Download, ChevronLeft, ChevronRight, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react'

const ITEMS_PER_PAGE = 25

export default function HotspotUserList() {
  const toast     = useToast()
  const { openModal } = useModal()
  const auth      = useStore((s) => s.auth)
  const connected = useStore((s) => s.connected)
  const addLog    = useStore((s) => s.addLog)

  const [users, setUsers]         = useState([])
  const [search, setSearch]       = useState('')
  const [loading, setLoading]     = useState(true)
  const [deletingId, setDeletingId] = useState(null)
  const [page, setPage]           = useState(1)
  const [sortField, setSortField] = useState('name')
  const [sortDir, setSortDir]     = useState('asc')

  const fetchUsers = useCallback(async () => {
    if (!auth) return
    try {
      const data = await mkRequest('/ip/hotspot/user', auth)
      setUsers(Array.isArray(data) ? data : (data ? [data] : []))
    } catch (e) {
      addLog(`User list sync failed: ${e.message}`, 'err')
      if (e.status === 401) useStore.getState().disconnect()
    } finally {
      setLoading(false)
    }
  }, [auth, addLog])

  usePolling(fetchUsers, 15_000, connected)

  const filteredUsers = useMemo(() => {
    const q = search.toLowerCase()
    let filtered = users.filter(
      (u) =>
        // FIX: Guard against undefined name/profile fields. RouterOS doesn't
        // guarantee all fields are present. Previously, u.name.toLowerCase()
        // and u.profile.toLowerCase() would throw TypeError, crashing and
        // unmounting the entire component tree.
        (u.name?.toLowerCase() ?? '').includes(q) ||
        (u.comment && u.comment.toLowerCase().includes(q)) ||
        (u.profile?.toLowerCase() ?? '').includes(q)
    )

    filtered.sort((a, b) => {
      const aVal = a[sortField] ?? ''
      const bVal = b[sortField] ?? ''
      const multiplier = sortDir === 'asc' ? 1 : -1
      return String(aVal).localeCompare(String(bVal)) * multiplier
    })

    return filtered
  }, [users, search, sortField, sortDir])

  const totalPages = Math.ceil(filteredUsers.length / ITEMS_PER_PAGE)
  const paginatedUsers = filteredUsers.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE)

  const handleSort = (field) => {
    if (sortField === field) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc')
    } else {
      setSortField(field)
      setSortDir('asc')
    }
    setPage(1)
  }

  const SortIcon = ({ field }) => {
    if (sortField !== field) return <ArrowUpDown size={12} style={{ opacity: 0.3 }} />
    return sortDir === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />
  }

  const deleteUser = async (id, name) => {
    const result = await openModal({
      title: 'Delete User?',
      message: `Are you sure you want to delete user "${name}"? This action cannot be undone.`,
      type: 'danger',
      confirmText: 'Delete',
      confirmDanger: true,
    })

    if (!result.confirmed) return

    setDeletingId(id)
    try {
      // Use POST with remove command instead of DELETE for better compatibility
      await mkRequest('/ip/hotspot/user/remove', auth, 'POST', {
        '.id': id,
      })
      addLog(`User deleted: ${name}`, 'warn')
      toast(`Deleted ${name}`, 'ok')
      fetchUsers()
    } catch (e) {
      addLog(`Delete failed: ${e.message}`, 'err')
      toast(`Delete failed: ${e.message}`, 'err')
    } finally {
      setDeletingId(null)
    }
  }

  const handleExport = () => {
    exportUsersToCSV(filteredUsers, `hotspot-users-${new Date().toISOString().split('T')[0]}.csv`)
    addLog(`Exported ${filteredUsers.length} users to CSV`, 'ok')
    toast(`Exported ${filteredUsers.length} users`, 'ok')
  }

  if (loading && users.length === 0) {
    return <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-dim)' }}>Syncing user database…</div>
  }

  return (
    <div className="glass card animate-fade-in" style={{ marginTop: '2rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: '1.5rem', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: '200px' }}>
          <div style={{ 
            background: 'rgba(79, 70, 229, 0.1)', 
            padding: '8px', borderRadius: '10px', color: 'var(--accent)' 
          }}>
            <Users size={20} />
          </div>
          <h2 style={{ flex: 1 }}>Registered Users</h2>
        </div>
        
        <div style={{ position: 'relative', flex: '1 1 300px' }}>
          <input 
            type="text" 
            className="input" 
            placeholder="Search username or comment..." 
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              // FIX: Reset to page 1 whenever the search query changes.
              // Without this, if the user is on page 4 and the search narrows
              // results to 1 page, paginatedUsers is empty and the table shows
              // nothing with no explanation.
              setPage(1)
            }}
            style={{ paddingLeft: '32px' }}
          />
          <svg style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }} 
            width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>
          </svg>
        </div>
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--glass-border)', color: 'var(--text-dim)' }}>
              <th style={{ padding: '0 1rem 10px', cursor: 'pointer' }} onClick={() => handleSort('name')}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  Username <SortIcon field="name" />
                </span>
              </th>
              <th style={{ padding: '0 1rem 10px', cursor: 'pointer' }} onClick={() => handleSort('profile')}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  Profile <SortIcon field="profile" />
                </span>
              </th>
              <th style={{ padding: '0 1rem 10px' }}>Comment</th>
              <th style={{ padding: '0 1rem 10px', textAlign: 'right' }}>
                <button className="btn-icon" onClick={handleExport} title="Export to CSV">
                  <Download size={14} />
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            {paginatedUsers.length === 0 ? (
              <tr>
                <td colSpan={4} style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-dim)', fontSize: 12 }}>
                  {search ? 'No users match your search' : 'No vouchers found in database'}
                </td>
              </tr>
            ) : (
              paginatedUsers.map((u) => (
                <tr key={u['.id']} style={{ borderBottom: '1px solid var(--glass-border)' }}>
                  <td style={{ padding: '0.875rem 1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontWeight: 600, fontFamily: 'var(--font-mono)' }}>{u.name}</span>
                      {u.disabled === 'true' && <span style={{ fontSize: 10, color: 'var(--danger)' }}>(Disabled)</span>}
                    </div>
                  </td>
                  <td style={{ padding: '0.875rem 1rem' }}>
                    <span style={{ 
                      fontSize: 11, background: 'rgba(255,255,255,0.05)', 
                      padding: '2px 6px', borderRadius: 4, color: 'var(--text-dim)' 
                    }}>
                      {u.profile}
                    </span>
                  </td>
                  <td style={{ padding: '0.875rem 1rem', color: 'var(--text-dim)', fontSize: 12 }}>
                    {u.comment || '—'}
                  </td>
                  <td style={{ padding: '0.875rem 1rem', textAlign: 'right' }}>
                    <button
                      className="btn-danger"
                      disabled={deletingId === u['.id']}
                      onClick={() => deleteUser(u['.id'], u.name)}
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

      {/* Pagination */}
      {totalPages > 1 && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid var(--glass-border)' }}>
          <span style={{ fontSize: 12, color: 'var(--text-dim)' }}>
            Showing {(page - 1) * ITEMS_PER_PAGE + 1}-{Math.min(page * ITEMS_PER_PAGE, filteredUsers.length)} of {filteredUsers.length}
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              className="btn-icon"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
            >
              <ChevronLeft size={16} />
            </button>
            <span style={{ fontSize: 13, padding: '6px 12px', color: 'var(--text)' }}>
              Page {page} of {totalPages}
            </span>
            <button
              className="btn-icon"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      {filteredUsers.length > 0 && totalPages === 1 && (
        <div style={{ marginTop: '1rem', textAlign: 'center', fontSize: 12, color: 'var(--text-dim)' }}>
          {filteredUsers.length} total users
        </div>
      )}
    </div>
  )
}
