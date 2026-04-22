/**
 * MikroTik REST API client.
 *
 * All requests go to /router-api/... which Vite proxies to
 * <VITE_ROUTER_URL>/rest/... — this eliminates both CORS and
 * self-signed-certificate problems entirely (Node handles the TLS).
 */

const TIMEOUT_MS = 8_000

export async function mkRequest(path, auth, method = 'GET', body = null) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)

  try {
    const res = await fetch(`/router-api${path}`, {
      method,
      headers: {
        Authorization:  `Basic ${auth}`,
        'Content-Type': 'application/json',
        Accept:         'application/json',
      },
      body:   body ? JSON.stringify(body) : null,
      signal: controller.signal,
    })

    clearTimeout(timer)

    if (!res.ok) {
      let detail = ''
      try {
        const err = await res.json()
        detail = err.detail || err.message || ''
      } catch (_) {}
      
      const error = new Error(`HTTP ${res.status}${detail ? ': ' + detail : ''}`)
      error.status = res.status
      throw error
    }

    if (res.status === 204) return null
    return await res.json()

  } catch (err) {
    clearTimeout(timer)
    if (err.name === 'AbortError') {
      throw new Error(`Timed out after ${TIMEOUT_MS / 1000}s`)
    }
    throw err
  }
}

/** Unicode-safe base64 — btoa() throws on chars above U+00FF. */
export function safeBase64(str) {
  const bytes = new TextEncoder().encode(str)
  let binary = ''
  bytes.forEach((b) => (binary += String.fromCharCode(b)))
  return btoa(binary)
}

/** Cryptographically random voucher code (no O/0 or I/1 ambiguity). */
export function randomCode(length = 8) {
  const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const buf = new Uint32Array(length)
  crypto.getRandomValues(buf)
  return Array.from(buf, (n) => ALPHABET[n % ALPHABET.length]).join('')
}

export function formatBytes(raw) {
  const n = parseInt(raw, 10)
  if (isNaN(n) || n <= 0) return '0 B'
  if (n < 1024)           return `${n} B`
  if (n < 1_048_576)      return `${(n / 1024).toFixed(1)} KB`
  if (n < 1_073_741_824)  return `${(n / 1_048_576).toFixed(2)} MB`
  return `${(n / 1_073_741_824).toFixed(2)} GB`
}

// ── System ────────────────────────────────────────────────────────────────
export async function getSystemResources(auth) {
  const data = await mkRequest('/system/resource', auth)
  return Array.isArray(data) ? data[0] : data
}

export async function getSystemRouterboard(auth) {
  const data = await mkRequest('/system/routerboard', auth)
  return Array.isArray(data) ? data[0] : data
}

export async function rebootRouter(auth) {
  return mkRequest('/system/reboot', auth, 'POST')
}

// ── Interfaces ────────────────────────────────────────────────────────────
export async function getInterfaces(auth) {
  return mkRequest('/interface', auth)
}

export async function setInterfaceDisabled(auth, id, disabled) {
  return mkRequest(`/interface/${encodeURIComponent(id)}`, auth, 'PATCH', {
    disabled: disabled.toString(),
  })
}

// ── IP Management ─────────────────────────────────────────────────────────
export async function getIpAddresses(auth) {
  return mkRequest('/ip/address', auth)
}

export async function setIpAddressDisabled(auth, id, disabled) {
  return mkRequest(`/ip/address/${encodeURIComponent(id)}`, auth, 'PATCH', {
    disabled: disabled.toString(),
  })
}

export async function getDhcpLeases(auth) {
  return mkRequest('/ip/dhcp-server/lease', auth)
}

export async function getDnsSettings(auth) {
  const data = await mkRequest('/ip/dns', auth)
  return Array.isArray(data) ? data[0] : data
}

// ── Firewall ──────────────────────────────────────────────────────────────
export async function getFirewallFilterRules(auth) {
  return mkRequest('/ip/firewall/filter', auth)
}

export async function setFirewallFilterDisabled(auth, id, disabled) {
  return mkRequest(`/ip/firewall/filter/${encodeURIComponent(id)}`, auth, 'PATCH', {
    disabled: disabled.toString(),
  })
}

export async function getFirewallNatRules(auth) {
  return mkRequest('/ip/firewall/nat', auth)
}

// ── Hotspot ───────────────────────────────────────────────────────────────
export async function getHotspotActive(auth) {
  return mkRequest('/ip/hotspot/active', auth)
}

export async function getHotspotUsers(auth) {
  return mkRequest('/ip/hotspot/user', auth)
}

export async function getHotspotUser(auth, id) {
  return mkRequest(`/ip/hotspot/user/${encodeURIComponent(id)}`, auth)
}

export async function updateHotspotUser(auth, id, data) {
  return mkRequest(`/ip/hotspot/user/${encodeURIComponent(id)}`, auth, 'PATCH', data)
}

export async function deleteHotspotUser(auth, id) {
  return mkRequest(`/ip/hotspot/user/${encodeURIComponent(id)}`, auth, 'DELETE')
}

export async function getHotspotProfiles(auth) {
  return mkRequest('/ip/hotspot/user/profile', auth)
}

export async function createHotspotProfile(auth, data) {
  return mkRequest('/ip/hotspot/user/profile', auth, 'POST', data)
}

export async function updateHotspotProfile(auth, id, data) {
  return mkRequest(`/ip/hotspot/user/profile/${encodeURIComponent(id)}`, auth, 'PATCH', data)
}

export async function deleteHotspotProfile(auth, id) {
  return mkRequest(`/ip/hotspot/user/profile/${encodeURIComponent(id)}`, auth, 'DELETE')
}

export async function getHotspotCookies(auth) {
  return mkRequest('/ip/hotspot/cookie', auth)
}

export async function deleteHotspotCookie(auth, id) {
  return mkRequest(`/ip/hotspot/cookie/${encodeURIComponent(id)}`, auth, 'DELETE')
}

export async function getHotspotHosts(auth) {
  return mkRequest('/ip/hotspot/host', auth)
}

export async function getHotspotBindings(auth) {
  return mkRequest('/ip/hotspot/ip-binding', auth)
}

export async function createHotspotBinding(auth, data) {
  return mkRequest('/ip/hotspot/ip-binding', auth, 'POST', data)
}

export async function updateHotspotBinding(auth, id, data) {
  return mkRequest(`/ip/hotspot/ip-binding/${encodeURIComponent(id)}`, auth, 'PATCH', data)
}

export async function deleteHotspotBinding(auth, id) {
  return mkRequest(`/ip/hotspot/ip-binding/${encodeURIComponent(id)}`, auth, 'DELETE')
}

export async function getHotspotWalledGarden(auth) {
  return mkRequest('/ip/hotspot/walled-garden', auth)
}
