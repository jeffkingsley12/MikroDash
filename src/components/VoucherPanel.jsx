import { useEffect, useState, useRef } from 'react'
import { mkRequest, randomCode, getHotspotProfiles } from '../api/mikrotik'
import useStore from '../store/useStore'
import { useToast } from '../hooks/useToast'
import { useModal } from '../hooks/useModal'
import { exportVouchersToCSV, parseCSVUsers } from '../utils/csvExport'
import { Download, Upload, FileSpreadsheet } from 'lucide-react'

const CODE_RE = /^[A-Z0-9\-_]{3,24}$/
// FIX: Number of concurrent API requests during CSV import.
// Sequential import (one await per user) is O(n × RTT): 100 users at 50ms RTT
// takes 5 seconds. Parallel batching reduces that to O(ceil(n/BATCH) × RTT).
const IMPORT_BATCH_SIZE = 10

export default function VoucherPanel() {
  const toast     = useToast()
  const { openModal } = useModal()
  const auth      = useStore((s) => s.auth)
  const connected = useStore((s) => s.connected)
  const addLog    = useStore((s) => s.addLog)
  const setBatch  = useStore((s) => s.setBatchCodes)
  const batch     = useStore((s) => s.batchCodes)

  const [profiles, setProfiles] = useState([{ name: 'default' }])
  const [code, setCode]         = useState('')
  const [pass, setPass]         = useState('')
  const [profile, setProfile]   = useState('default')
  const [loading, setLoading]   = useState(false)
  const [importing, setImporting] = useState(false)
  const fileInputRef = useRef(null)

  useEffect(() => {
    if (!auth) return
    const fetchProfiles = async () => {
      try {
        const data = await getHotspotProfiles(auth)
        if (Array.isArray(data)) {
          setProfiles(data)
          // If current profile not in list, pick first one
          setProfile((prev) => data.some((p) => p.name === prev) ? prev : data[0].name)
        }
      } catch (e) {
        // FIX: Call addLog via getState() so we don't need it in the dep array.
        // addLog is a stable Zustand action but including it in deps here is an
        // ESLint exhaustive-deps violation and causes confusion in code review.
        useStore.getState().addLog(`Failed to fetch profiles: ${e.message}`, 'warn')
      }
    }
    fetchProfiles()
  }, [auth])

  function genCode() { setCode(randomCode(8)) }

  function handleExportCSV() {
    const vouchers = batch.map((c) => ({
      code: c,
      password: pass || c,
      profile,
    }))
    exportVouchersToCSV(vouchers, `vouchers-${profile}-${new Date().toISOString().split('T')[0]}.csv`)
    addLog(`Exported ${vouchers.length} vouchers to CSV`, 'ok')
    toast(`Exported ${vouchers.length} vouchers`, 'ok')
  }

  async function handleImportCSV(file) {
    if (!file) return
    setImporting(true)

    try {
      const text = await file.text()
      const users = parseCSVUsers(text)

      if (users.length === 0) {
        toast('No valid users found in CSV', 'err')
        return
      }

      const result = await openModal({
        title: 'Import Vouchers',
        message: `Found ${users.length} users in CSV. Select profile for imported vouchers:`,
        type: 'info',
        confirmText: 'Import All',
        inputs: [
          {
            name: 'profile',
            label: 'Profile',
            type: 'select',
            options: profiles.map((p) => ({ value: p.name, label: p.name })),
            defaultValue: profile,
          },
        ],
      })

      if (!result.confirmed) return

      const importProfile = result.data.profile
      let success = 0
      let failed = 0

      // FIX: Replaced sequential for-await loop with parallel batching.
      // Previously, each user was imported one at a time: 100 users × 50ms RTT
      // = 5 seconds of blocking import. With IMPORT_BATCH_SIZE=10, the same
      // 100 users complete in ~500ms (10 batches of 10 concurrent requests).
      // Promise.allSettled is used so a single failed user doesn't abort the rest.
      for (let i = 0; i < users.length; i += IMPORT_BATCH_SIZE) {
        const batch = users.slice(i, i + IMPORT_BATCH_SIZE)
        const results = await Promise.allSettled(
          batch.map((user) =>
            mkRequest('/ip/hotspot/user', auth, 'POST', {
              name:     user.name,
              password: user.password || user.name,
              profile:  importProfile,
              comment:  `CSV Import · ${new Date().toISOString()}`,
            })
          )
        )
        for (const r of results) {
          if (r.status === 'fulfilled') success++
          else failed++
        }
      }

      addLog(`CSV Import: ${success} created, ${failed} failed`, success > 0 ? 'ok' : 'err')
      toast(`Imported ${success} vouchers${failed > 0 ? `, ${failed} failed` : ''}`, success > 0 ? 'ok' : 'err')
    } catch (e) {
      toast(`Import failed: ${e.message}`, 'err')
    } finally {
      setImporting(false)
      // FIX: Guard against null ref. If the component unmounted during the
      // async import (e.g. user navigated away), fileInputRef.current is null
      // and `.value = ''` throws a TypeError.
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  async function createVoucher() {
    const finalCode = (code.trim() || randomCode(8)).toUpperCase()
    const finalPass = pass.trim() || finalCode

    if (!CODE_RE.test(finalCode)) return toast('Code must be 3–24 alphanumeric characters', 'err')
    if (!connected) return toast('Connect to router first', 'err')

    setLoading(true)
    try {
      await mkRequest('/ip/hotspot/user', auth, 'POST', {
        name:    finalCode,
        password: finalPass,
        profile,
        comment: `Web Dashboard · ${new Date().toISOString()}`,
      })
      addLog(`Voucher created: ${finalCode} (profile: ${profile})`, 'ok')
      toast(`Voucher ${finalCode} created!`, 'ok')
      setCode('')
      setPass('')
    } catch (e) {
      addLog(`Create voucher error: ${e.message}`, 'err')
      toast(`Failed: ${e.message}`, 'err')
      if (e.status === 401) useStore.getState().disconnect()
    } finally {
      setLoading(false)
    }
  }

  function generateBatch(count) {
    const codes = Array.from({ length: count }, () => randomCode(8))
    setBatch(codes)
    addLog(`Generated ${count} batch codes.`, 'info')
  }

  const profileLabel = profiles.find((p) => p.name === profile)?.name ?? profile

  return (
    <>
      <div className="glass card animate-fade-in" style={{ borderTop: '2px solid var(--accent)' }}>
        <h2 style={{ marginBottom: '1.5rem' }}>Generate Voucher</h2>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label className="label">User Profile</label>
            <select className="select" value={profile} onChange={(e) => setProfile(e.target.value)}>
              {profiles.map((p) => <option key={p.name} value={p.name}>{p.name}</option>)}
            </select>
          </div>

          <div>
            <label className="label">Voucher Code</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="input mono-input"
                type="text"
                placeholder="Auto-generate or type…"
                value={code}
                maxLength={24}
                spellCheck={false}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
              />
              <button className="btn-icon" title="Generate random code" onClick={genCode}>🎲</button>
            </div>
          </div>

          <div>
            <label className="label">
              Password{' '}
              <span style={{ color: 'var(--text-dim)', textTransform: 'none', letterSpacing: 0, fontWeight: 400 }}>
                (blank = same as code)
              </span>
            </label>
            <input
              className="input mono-input"
              type="text"
              placeholder="Optional separate password"
              value={pass}
              maxLength={32}
              spellCheck={false}
              onChange={(e) => setPass(e.target.value)}
            />
          </div>

          <button
            className="btn-primary"
            style={{ width: '100%', justifyContent: 'center', padding: 11 }}
            onClick={createVoucher}
            disabled={loading || !connected}
          >
            {loading
              ? <><span className="spinner" /> Creating…</>
              : <>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="2.5"><path d="M12 5v14M5 12h14" /></svg>
                  Create &amp; Activate Voucher
                </>}
          </button>
        </div>

        {/* Batch Print & CSV */}
        <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--glass-border)' }}>
          <p style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-dim)',
            textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 10 }}>
            Batch Operations
          </p>

          {/* CSV Import/Export */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
            <input
              type="file"
              ref={fileInputRef}
              accept=".csv"
              style={{ display: 'none' }}
              onChange={(e) => handleImportCSV(e.target.files[0])}
            />
            <button
              className="glass glass-hover"
              style={{ padding: '6px 14px', borderRadius: 8, fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}
              onClick={() => fileInputRef.current?.click()}
              disabled={importing || !connected}
            >
              <Upload size={12} />
              {importing ? 'Importing…' : 'Import CSV'}
            </button>
            {batch.length > 0 && (
              <button
                className="glass glass-hover"
                style={{ padding: '6px 14px', borderRadius: 8, fontSize: 12, display: 'flex', alignItems: 'center', gap: 6, color: 'var(--success)' }}
                onClick={handleExportCSV}
              >
                <Download size={12} />
                Export CSV
              </button>
            )}
          </div>

          {/* Batch Generator */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="glass glass-hover" style={{ padding: '6px 14px', borderRadius: 8, fontSize: 12 }}
              onClick={() => generateBatch(6)}>
              Generate 6
            </button>
            <button className="glass glass-hover" style={{ padding: '6px 14px', borderRadius: 8, fontSize: 12 }}
              onClick={() => generateBatch(12)}>
              Generate 12
            </button>
            <button className="glass glass-hover" style={{ padding: '6px 14px', borderRadius: 8, fontSize: 12 }}
              onClick={() => generateBatch(24)}>
              Generate 24
            </button>
            {batch.length > 0 && (
              <button className="glass glass-hover"
                style={{ padding: '6px 14px', borderRadius: 8, fontSize: 12, color: 'var(--accent2)', display: 'flex', alignItems: 'center', gap: 6 }}
                onClick={() => window.print()}>
                <FileSpreadsheet size={12} />
                Print {batch.length} Vouchers
              </button>
            )}
          </div>

          {batch.length > 0 && (
            <div style={{
              marginTop: 12,
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 8,
            }}>
              {batch.map((c) => (
                <div key={c} style={{
                  border: '1px dashed var(--glass-border)',
                  borderRadius: 8,
                  padding: '10px 6px',
                  textAlign: 'center',
                  background: 'rgba(0,0,0,0.2)',
                }}>
                  <div style={{ fontSize: 9, color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '.06em' }}>
                    WiFi Code
                  </div>
                  <div style={{
                    fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 700,
                    color: '#a5b4fc', letterSpacing: '.06em', margin: '4px 0',
                  }}>
                    {c}
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--text-dim)' }}>{profileLabel}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {batch.length > 0 && (
        <div className="voucher-print-sheet">
          {batch.map((c) => (
            <div key={c} className="voucher-print-card">
              <div className="vpc-label">WiFi Voucher</div>
              <div className="vpc-code">{c}</div>
              <div className="vpc-profile">{profileLabel}</div>
              <div className="vpc-date">{new Date().toLocaleDateString()}</div>
            </div>
          ))}
        </div>
      )}
    </>
  )
}
