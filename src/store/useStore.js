import { create } from 'zustand'

const MAX_LOG_LINES = 120

// Atomic counter — no Date.now()+Math.random() collision risk
let _logId = 0

/**
 * Log type normalisation.
 * Pages call addLog with 'error'/'warning'/'success'; components use
 * 'err'/'warn'/'ok'. Map both to the canonical set used by ConsoleLog.
 */
const TYPE_MAP = {
  error:   'err',
  warning: 'warn',
  success: 'ok',
  // pass-through for canonical types
  err:  'err',
  warn: 'warn',
  ok:   'ok',
  info: 'info',
}

const useStore = create((set) => ({
  // ── Connection ──────────────────────────────────────────────────────
  connected:   false,
  routerName:  '',
  auth:        '',

  // ── Router data (shared across pages) ───────────────────────────────
  sessions:    [],
  batchCodes:  [],
  logs:        [],

  // ── Actions ─────────────────────────────────────────────────────────
  setConnected: (connected, routerName = '') => set({ connected, routerName }),
  setAuth:      (auth) => set({ auth }),
  setSessions:  (sessions) => set({ sessions }),
  setBatchCodes:(codes) => set({ batchCodes: codes }),

  addLog: (msg, rawType = 'info') =>
    set((state) => {
      const type  = TYPE_MAP[rawType] ?? 'info'
      const entry = {
        id:   ++_logId,
        time: new Date().toLocaleTimeString(),
        msg:  String(msg),
        type,
      }
      const logs = [...state.logs, entry].slice(-MAX_LOG_LINES)
      return { logs }
    }),

  disconnect: () =>
    set({
      connected:   false,
      routerName:  '',
      auth:        '',
      sessions:    [],
      batchCodes:  [],
      // logs intentionally kept — useful for post-mortem debugging
    }),
}))

export default useStore
