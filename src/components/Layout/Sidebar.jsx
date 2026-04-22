import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard, Network, Globe,
  ShieldCheck, Wifi, Settings, Activity,
} from 'lucide-react'
import useStore from '../../store/useStore'

const navItems = [
  { path: '/',           name: 'Dashboard',    icon: LayoutDashboard, end: true },
  { path: '/interfaces', name: 'Interfaces',   icon: Network },
  { path: '/ip',         name: 'IP Management',icon: Globe },
  { path: '/firewall',   name: 'Firewall',     icon: ShieldCheck },
  { path: '/hotspot',    name: 'Hotspot',      icon: Wifi },
  { path: '/system',     name: 'System',       icon: Settings },
]

export default function Sidebar() {
  // FIX: was hardcoded "Connected" — now reads from real store state
  const connected  = useStore((s) => s.connected)
  const routerName = useStore((s) => s.routerName)

  return (
    <aside
      className="glass"
      style={{
        width: 'var(--sidebar-width)',
        height: '100vh',
        position: 'fixed',
        left: 0, top: 0,
        zIndex: 100,
        padding: '1.5rem 1rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '1.5rem',
        borderRight: '1px solid var(--glass-border)',
      }}
    >
      {/* Brand */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0 0.5rem' }}>
        <div style={{
          background: 'var(--accent)',
          padding: '8px',
          borderRadius: '10px',
          boxShadow: '0 0 16px var(--accent-glow)',
          display: 'flex',
        }}>
          <Activity size={20} color="white" />
        </div>
        <span style={{ fontSize: '1.1rem', fontWeight: 700, letterSpacing: '-0.02em' }}>
          Mikro<span style={{ color: '#a5b4fc' }}>Dash</span>
        </span>
      </div>

      {/* Nav */}
      <nav style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        {navItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.end}   // FIX: prevents "/" matching every route
            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
          >
            <item.icon size={18} />
            <span>{item.name}</span>
          </NavLink>
        ))}
      </nav>

      {/* Connection status — real data */}
      <div style={{ marginTop: 'auto' }}>
        <div
          className="glass"
          style={{ padding: '0.875rem 1rem', borderRadius: '12px', fontSize: '0.8rem' }}
        >
          <p style={{ color: 'var(--text-dim)', marginBottom: '0.4rem', fontSize: '0.7rem',
            textTransform: 'uppercase', letterSpacing: '.06em' }}>Router Status</p>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <div style={{
              width: 8, height: 8, borderRadius: '50%',
              background: connected ? 'var(--success)' : 'var(--danger)',
              boxShadow: connected ? '0 0 6px var(--success)' : 'none',
            }} />
            <span style={{ fontWeight: 600, color: connected ? 'var(--success)' : 'var(--text-dim)' }}>
              {connected ? routerName.split(' · ')[0] || 'Connected' : 'Disconnected'}
            </span>
          </div>
        </div>
      </div>
    </aside>
  )
}
