/** 雇佣闸门：付款成功才解锁坐镇。计分以 Celo 主网 + attribution tag 为准。 */

export type HireStatus = {
  hired: boolean
  demo: boolean
  txHash?: string
  payer?: string
  checkedAt?: number
}

const KEY = 'celo.junshi.hire.v1'

export function loadHire(): HireStatus {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { hired: false, demo: false }
    return JSON.parse(raw) as HireStatus
  } catch {
    return { hired: false, demo: false }
  }
}

export function saveHire(s: HireStatus) {
  localStorage.setItem(KEY, JSON.stringify(s))
}

export function clearHire() {
  localStorage.removeItem(KEY)
}

const HIRE_API = (import.meta.env.VITE_HIRE_API as string | undefined) || 'https://www.sanguoxiangqi.cn/celo-api/hire'

export type HireConfig = {
  chainId: number
  payTo: string
  priceUsdt: string
  usdt: string
  selfVerified: boolean
  allowDemo: boolean
  attributionTagPresent: boolean
  agentId?: string
}

export async function fetchHireConfig(): Promise<HireConfig | null> {
  try {
    const r = await fetch(`${HIRE_API}/config`, { method: 'GET' })
    if (!r.ok) return null
    return (await r.json()) as HireConfig
  } catch {
    return null
  }
}

export async function verifyHire(txHash: string): Promise<{ ok: boolean; demo?: boolean; error?: string; payer?: string }> {
  try {
    const r = await fetch(`${HIRE_API}/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ txHash }),
    })
    const j = (await r.json()) as { ok?: boolean; demo?: boolean; error?: string; payer?: string }
    if (!r.ok || !j.ok) return { ok: false, error: j.error || `HTTP ${r.status}` }
    return { ok: true, demo: !!j.demo, payer: j.payer }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
}

export async function unlockDemo(): Promise<{ ok: boolean; error?: string }> {
  try {
    const r = await fetch(`${HIRE_API}/demo-unlock`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
    const j = (await r.json()) as { ok?: boolean; error?: string; receipt?: string }
    if (!r.ok || !j.ok) return { ok: false, error: j.error || `HTTP ${r.status}` }
    saveHire({ hired: true, demo: true, txHash: j.receipt || 'demo', checkedAt: Date.now() })
    return { ok: true }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
}
