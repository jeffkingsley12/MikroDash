import { useEffect, useRef } from 'react'
import useStore from '../store/useStore'

// FIX: `addLog` was destructured but never used — removed.

const TYPE_COLOR = {
  info: '#58a6ff',
  ok:   'var(--success)',
  err:  'var(--danger)',
  warn: 'var(--warning)',
}

export default function ConsoleLog() {
  const logs      = useStore((s) => s.logs)
  const bottomRef = useRef()

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [logs.length])

  return (
    <div style={{
      marginTop: '2rem',
      background: 'rgba(0,0,0,0.4)',
      border: '1px solid var(--glass-border)',
      borderRadius: '12px',
      padding: '14px 16px',
      height: 148,
      overflowY: 'auto',
      fontFamily: 'var(--font-mono)',
      fontSize: 11,
      lineHeight: 1.7,
      scrollbarWidth: 'thin',
      scrollbarColor: 'var(--glass-border) transparent',
    }}>
      {logs.length === 0 && (
        <span style={{ color: 'var(--muted)' }}>
          &gt; System ready. Enter router details to connect.
        </span>
      )}
      {logs.map((entry) => (
        <div key={entry.id} style={{ display: 'flex', gap: 10 }}>
          <span style={{ color: 'var(--text-dim)', flexShrink: 0 }}>{entry.time}</span>
          <span style={{ color: TYPE_COLOR[entry.type] ?? TYPE_COLOR.info }}>
            {entry.msg}
          </span>
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  )
}
