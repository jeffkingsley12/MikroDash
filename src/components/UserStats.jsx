import { useMemo, useState } from 'react'
import useStore from '../store/useStore'
import { formatBytes } from '../api/mikrotik'
import { Users, TrendingUp, Clock, Database, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react'

const SORT_FIELDS = {
  name: 'Username',
  uptime: 'Uptime',
  bytesIn: 'Downloaded',
  bytesOut: 'Uploaded',
}

/**
 * FIX: Parse RouterOS uptime strings ("1w2d3h4m5s", "3h20m", "45s") into a
 * total-seconds integer so the Uptime column sorts chronologically.
 * Previously, uptime was sorted as a plain string — "1w..." < "2d..." < "3h..."
 * alphabetically but NOT chronologically, giving completely wrong ordering.
 */
function uptimeToSeconds(str) {
  if (!str || str === '—') return -1
  const map = { w: 604800, d: 86400, h: 3600, m: 60, s: 1 }
  let total = 0
  for (const [, n, unit] of str.matchAll(/(\d+)([wdhms])/g)) {
    total += parseInt(n, 10) * (map[unit] ?? 0)
  }
  return total
}

export default function UserStats({ users = [], sessions = [] }) {
  const [sortField, setSortField] = useState('bytesIn')
  const [sortDir, setSortDir] = useState('desc')
  const [search, setSearch] = useState('')

  const stats = useMemo(() => {
    const activeUsers = new Set(sessions.map((s) => s.user))
    const totalUsers = users.length
    const activeCount = activeUsers.size
    const disabledCount = users.filter((u) => u.disabled === 'true').length

    let totalBytesIn = 0
    let totalBytesOut = 0
    sessions.forEach((s) => {
      // FIX: parseInt(undefined, 10) returns NaN. NaN + any number = NaN,
      // permanently poisoning the accumulator — every subsequent poll also
      // returns NaN because NaN + 0 = NaN. RouterOS omits bytes-in/bytes-out
      // for sessions that haven't transferred data yet, making this a real
      // production case. Number(x) returns NaN for undefined/null, so the
      // `|| 0` fallback safely coerces it to 0.
      totalBytesIn  += Number(s['bytes-in'])  || 0
      totalBytesOut += Number(s['bytes-out']) || 0
    })

    return {
      totalUsers,
      activeCount,
      inactiveCount: totalUsers - activeCount - disabledCount,
      disabledCount,
      totalBytesIn,
      totalBytesOut,
      totalSessions: sessions.length,
    }
  }, [users, sessions])

  const mergedData = useMemo(() => {
    const activeMap = new Map(sessions.map((s) => [s.user, s]))

    return users
      .map((user) => {
        const session = activeMap.get(user.name)
        return {
          id: user['.id'],
          name: user.name,
          profile: user.profile,
          comment: user.comment,
          disabled: user.disabled === 'true',
          isActive: !!session,
          uptime: session?.uptime || '—',
          // FIX: Same NaN guard as in stats above.
          bytesIn:  Number(session?.['bytes-in'])  || 0,
          bytesOut: Number(session?.['bytes-out']) || 0,
          ipAddress: session?.address || '—',
          macAddress: session?.['mac-address'] || '—',
        }
      })
      .filter(
        (u) =>
          (u.name?.toLowerCase() ?? '').includes(search.toLowerCase()) ||
          (u.profile?.toLowerCase() ?? '').includes(search.toLowerCase()) ||
          (u.comment && u.comment.toLowerCase().includes(search.toLowerCase()))
      )
      .sort((a, b) => {
        const multiplier = sortDir === 'asc' ? 1 : -1

        // FIX: Sort uptime by seconds, not lexicographically.
        if (sortField === 'uptime') {
          return (uptimeToSeconds(a.uptime) - uptimeToSeconds(b.uptime)) * multiplier
        }

        const aVal = a[sortField]
        const bVal = b[sortField]

        if (typeof aVal === 'number' && typeof bVal === 'number') {
          return (aVal - bVal) * multiplier
        }
        return String(aVal ?? '').localeCompare(String(bVal ?? '')) * multiplier
      })
  }, [users, sessions, search, sortField, sortDir])

  const handleSort = (field) => {
    if (sortField === field) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc')
    } else {
      setSortField(field)
      setSortDir('desc')
    }
  }

  const SortIcon = ({ field }) => {
    if (sortField !== field) return <ArrowUpDown size={12} style={{ opacity: 0.3 }} />
    return sortDir === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />
  }

  return (
    <div>
      {/* Stats Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
          gap: '1rem',
          marginBottom: '2rem',
        }}
      >
        <StatCard icon={Users} label="Total Users" value={stats.totalUsers} color="79, 70, 229" />
        <StatCard icon={TrendingUp} label="Active Now" value={stats.activeCount} color="34, 197, 94" />
        <StatCard
          icon={Database}
          label="Total Downloaded"
          value={formatBytes(stats.totalBytesIn)}
          color="0, 188, 212"
        />
        <StatCard
          icon={Database}
          label="Total Uploaded"
          value={formatBytes(stats.totalBytesOut)}
          color="245, 158, 11"
        />
      </div>

      {/* Search */}
      <div style={{ position: 'relative', marginBottom: '1.5rem' }}>
        <input
          type="text"
          className="input"
          placeholder="Search users, profiles, comments..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ paddingLeft: '40px' }}
        />
        <svg
          style={{
            position: 'absolute',
            left: 12,
            top: '50%',
            transform: 'translateY(-50%)',
            color: 'var(--text-dim)',
          }}
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
        >
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
        </svg>
        <span
          style={{
            position: 'absolute',
            right: 12,
            top: '50%',
            transform: 'translateY(-50%)',
            fontSize: 12,
            color: 'var(--text-dim)',
          }}
        >
          {mergedData.length} results
        </span>
      </div>

      {/* Users Table */}
      <div className="glass card animate-fade-in">
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--glass-border)', color: 'var(--text-dim)' }}>
                <th
                  style={{ padding: '0 1rem 10px', cursor: 'pointer' }}
                  onClick={() => handleSort('name')}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    User <SortIcon field="name" />
                  </span>
                </th>
                <th style={{ padding: '0 1rem 10px' }}>Profile</th>
                <th style={{ padding: '0 1rem 10px' }}>Status</th>
                <th
                  style={{ padding: '0 1rem 10px', cursor: 'pointer' }}
                  onClick={() => handleSort('uptime')}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Clock size={12} /> Uptime <SortIcon field="uptime" />
                  </span>
                </th>
                <th
                  style={{ padding: '0 1rem 10px', cursor: 'pointer' }}
                  onClick={() => handleSort('bytesIn')}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    Downloaded <SortIcon field="bytesIn" />
                  </span>
                </th>
                <th
                  style={{ padding: '0 1rem 10px', cursor: 'pointer' }}
                  onClick={() => handleSort('bytesOut')}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    Uploaded <SortIcon field="bytesOut" />
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {mergedData.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-dim)' }}>
                    {search ? 'No users match your search' : 'No users found'}
                  </td>
                </tr>
              ) : (
                mergedData.slice(0, 100).map((u) => (
                  <tr key={u.id} style={{ borderBottom: '1px solid var(--glass-border)', opacity: u.disabled ? 0.5 : 1 }}>
                    <td style={{ padding: '1rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontWeight: 600, fontFamily: 'var(--font-mono)' }}>{u.name}</span>
                        {u.disabled && (
                          <span
                            style={{
                              fontSize: 10,
                              color: 'var(--danger)',
                              background: 'rgba(239,68,68,0.1)',
                              padding: '2px 6px',
                              borderRadius: 4,
                            }}
                          >
                            Disabled
                          </span>
                        )}
                      </div>
                      {u.comment && (
                        <div style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 2 }}>{u.comment}</div>
                      )}
                    </td>
                    <td style={{ padding: '1rem' }}>
                      <span
                        style={{
                          fontSize: 11,
                          background: 'rgba(255,255,255,0.05)',
                          padding: '2px 8px',
                          borderRadius: 4,
                          color: 'var(--text-dim)',
                        }}
                      >
                        {u.profile}
                      </span>
                    </td>
                    <td style={{ padding: '1rem' }}>
                      {u.isActive ? (
                        <span
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 6,
                            fontSize: 12,
                            color: 'var(--success)',
                          }}
                        >
                          <span
                            style={{
                              width: 6,
                              height: 6,
                              borderRadius: '50%',
                              background: 'var(--success)',
                              boxShadow: '0 0 5px var(--success)',
                            }}
                          />
                          Online
                        </span>
                      ) : (
                        <span style={{ fontSize: 12, color: 'var(--text-dim)' }}>Offline</span>
                      )}
                    </td>
                    <td style={{ padding: '1rem', color: 'var(--text-dim)', fontSize: 12 }}>{u.uptime}</td>
                    <td style={{ padding: '1rem', fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--accent2)' }}>
                      {formatBytes(u.bytesIn)}
                    </td>
                    <td style={{ padding: '1rem', fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-dim)' }}>
                      {formatBytes(u.bytesOut)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {mergedData.length > 100 && (
          <div style={{ padding: '1rem', textAlign: 'center', color: 'var(--text-dim)', fontSize: 12 }}>
            Showing first 100 of {mergedData.length} results. Use search to filter.
          </div>
        )}
      </div>
    </div>
  )
}

function StatCard({ icon: Icon, label, value, color }) {
  return (
    <div className="glass card" style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
      <div
        style={{
          background: `rgba(${color}, 0.1)`,
          padding: 10,
          borderRadius: 10,
          color: `rgb(${color})`,
        }}
      >
        <Icon size={20} />
      </div>
      <div>
        <p style={{ color: 'var(--text-dim)', fontSize: 12, fontWeight: 500, marginBottom: 2 }}>{label}</p>
        <p style={{ fontSize: '1.25rem', fontWeight: 700 }}>{value}</p>
      </div>
    </div>
  )
}
