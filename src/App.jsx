import React from 'react'
import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout/Layout'
import ErrorBoundary from './components/ErrorBoundary'

// Pages
import Dashboard from './pages/Dashboard'
import Interfaces from './pages/Interfaces'
import IPManagement from './pages/IPManagement'
import Firewall from './pages/Firewall'
import Hotspot from './pages/Hotspot'
import System from './pages/System'

import useStore from './store/useStore'
import ConnectionBar from './components/ConnectionBar'
import ConsoleLog from './components/ConsoleLog'

export default function App() {
  const connected = useStore((s) => s.connected)

  // If not connected, show the connection screen
  if (!connected) {
    return (
      <div style={{ 
        minHeight: '100vh', 
        display: 'flex', 
        flexDirection: 'column', 
        alignItems: 'center', 
        justifyContent: 'center',
        padding: '20px'
      }}>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <h1 className="text-gradient" style={{ fontSize: '3rem', marginBottom: '1rem' }}>MikroDash</h1>
          <p style={{ color: 'var(--text-dim)', maxWidth: '400px' }}>
            Connect to your MikroTik router to begin managing your network with ease.
          </p>
        </div>
        <div className="glass card animate-fade-in" style={{ width: '100%', maxWidth: '500px' }}>
          <ConnectionBar />
        </div>
        <div style={{ width: '100%', maxWidth: '800px', marginTop: '2rem' }}>
          <ConsoleLog />
        </div>
      </div>
    )
  }

  return (
    <Layout>
      <ErrorBoundary>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/interfaces" element={<Interfaces />} />
          <Route path="/ip" element={<IPManagement />} />
          <Route path="/firewall" element={<Firewall />} />
          <Route path="/hotspot" element={<Hotspot />} />
          <Route path="/system" element={<System />} />
        </Routes>
      </ErrorBoundary>
      
      {/* Floating console log for system messages */}
      <div style={{ 
        position: 'fixed', 
        bottom: '2rem', 
        right: '2rem', 
        width: '400px', 
        zIndex: 200,
        pointerEvents: 'none'
      }}>
        <div style={{ pointerEvents: 'auto' }}>
          <ConsoleLog minimized={true} />
        </div>
      </div>
    </Layout>
  )
}
