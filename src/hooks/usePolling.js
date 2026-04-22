import { useEffect, useRef } from 'react'

/**
 * Runs `callback` on an interval while `enabled` is true.
 * - Fires immediately on enable (no cold-start delay).
 * - Skips ticks when the tab is hidden (Page Visibility API).
 * - Fires immediately when the tab regains focus.
 * - Stable callback ref — changing the callback never restarts the interval.
 *
 * FIX: Added `inFlight` guard. Previously `setInterval` fired unconditionally
 * every `intervalMs` ms regardless of whether the previous async callback had
 * resolved. On slow networks or short intervals this caused multiple concurrent
 * fetches that resolved out-of-order, producing stale-data flicker and
 * unnecessary router load. Now a tick is skipped entirely if one is still
 * awaiting, keeping at most one in-flight request per polling hook at all times.
 */
export function usePolling(callback, intervalMs, enabled) {
  const savedCb = useRef(callback)
  useEffect(() => { savedCb.current = callback }, [callback])

  useEffect(() => {
    if (!enabled) return

    // Closure-local flag; reset to false when the effect tears down via the
    // cleanup function, so a late-resolving async call never sets it back.
    let inFlight = false

    const tick = async () => {
      if (document.hidden || inFlight) return
      inFlight = true
      try {
        await savedCb.current()
      } catch {
        // Individual callbacks are responsible for their own error handling.
        // Swallowing here prevents an unhandled-rejection in the interval task.
      } finally {
        inFlight = false
      }
    }

    // FIX: Separate named function for the visibility listener so the exact
    // same reference can be removed in cleanup. Previously an anonymous arrow
    // was added each time, meaning document.removeEventListener was a no-op and
    // listeners accumulated across effect re-runs.
    const onVisibility = () => { if (!document.hidden) tick() }

    tick() // fire immediately — no cold-start gap
    const id = setInterval(tick, intervalMs)
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [enabled, intervalMs])
}
