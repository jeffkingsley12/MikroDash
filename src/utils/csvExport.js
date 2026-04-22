/**
 * CSV Export utilities for hotspot data
 */

function escapeCSV(value) {
  if (value == null) return ''
  const str = String(value)
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function exportUsersToCSV(users, filename = 'hotspot-users.csv') {
  const headers = ['Username', 'Profile', 'Disabled', 'Comment', 'Shared Users', 'Created']

  const rows = users.map((u) => [
    u.name,
    u.profile,
    u.disabled === 'true' ? 'Yes' : 'No',
    u.comment || '',
    u['shared-users'] || '1',
    u['.id']?.includes('*') ? 'System' : 'Manual',
  ])

  const csv = [headers.join(','), ...rows.map((row) => row.map(escapeCSV).join(','))].join('\n')

  downloadBlob(csv, filename, 'text/csv')
}

export function exportSessionsToCSV(sessions, filename = 'hotspot-sessions.csv') {
  const headers = ['Username', 'IP Address', 'MAC Address', 'Uptime', 'Bytes In', 'Bytes Out', 'Server']

  const rows = sessions.map((s) => [
    s.user,
    s.address,
    s['mac-address'] || '',
    s.uptime || '',
    s['bytes-in'] || '0',
    s['bytes-out'] || '0',
    s.server || '',
  ])

  const csv = [headers.join(','), ...rows.map((row) => row.map(escapeCSV).join(','))].join('\n')

  downloadBlob(csv, filename, 'text/csv')
}

export function exportVouchersToCSV(vouchers, filename = 'vouchers.csv') {
  const headers = ['Code', 'Password', 'Profile', 'Generated At', 'Printed']

  const rows = vouchers.map((v) => [
    v.code,
    v.password || v.code,
    v.profile,
    new Date().toISOString(),
    'No',
  ])

  const csv = [headers.join(','), ...rows.map((row) => row.map(escapeCSV).join(','))].join('\n')

  downloadBlob(csv, filename, 'text/csv')
}

export function parseCSVUsers(csvText) {
  const lines = csvText.trim().split('\n')
  if (lines.length < 2) return []

  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase())
  const users = []

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue

    const values = parseCSVLine(line)
    if (values.length < 2) continue

    const user = {}
    headers.forEach((header, idx) => {
      const val = values[idx]
      if (val != null) {
        if (header === 'username' || header === 'name') user.name = val
        if (header === 'profile') user.profile = val
        if (header === 'password') user.password = val
        if (header === 'comment') user.comment = val
      }
    })

    if (user.name) users.push(user)
  }

  return users
}

function parseCSVLine(line) {
  const values = []
  let current = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i++) {
    const char = line[i]

    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (char === ',' && !inQuotes) {
      values.push(current.trim())
      current = ''
    } else {
      current += char
    }
  }

  values.push(current.trim())
  return values
}

function downloadBlob(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
