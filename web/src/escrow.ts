/** DeskEscrow settle-intent client (oracle signs server-side). */

const ESCROW_API =
  (import.meta.env.VITE_ESCROW_API as string | undefined) || 'https://www.sanguoxiangqi.cn/celo-api/escrow'

export type EscrowConfig = {
  chainId: number
  escrow: string | null
  token: string
  oracleReady: boolean
  evidence: boolean
}

export type SettleIntent = {
  ok: boolean
  escrow: string
  tableId: string
  boardHash: string
  winner: string
  eliminated: boolean[]
  reason: number
  deadline: string
  signature: string
  oracle: string
  celoscan: string
  error?: string
}

export async function fetchEscrowConfig(): Promise<EscrowConfig | null> {
  try {
    const r = await fetch(`${ESCROW_API}/config`)
    if (!r.ok) return null
    return (await r.json()) as EscrowConfig
  } catch {
    return null
  }
}

/** Lightweight board fingerprint for oracle message (not consensus-critical). */
export async function boardHashHex(payload: unknown): Promise<`0x${string}`> {
  const enc = new TextEncoder()
  const buf = await crypto.subtle.digest('SHA-256', enc.encode(JSON.stringify(payload)))
  return ('0x' + [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')) as `0x${string}`
}

export async function requestSettleIntent(body: {
  tableId: string
  boardHash: string
  winner: string
  eliminated: boolean[]
  reason: number
}): Promise<SettleIntent> {
  try {
    const r = await fetch(`${ESCROW_API}/settle-intent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const j = (await r.json()) as SettleIntent
    if (!r.ok || !j.ok) return { ...j, ok: false, error: (j as { error?: string }).error || `HTTP ${r.status}` }
    return j
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : String(e),
    } as SettleIntent
  }
}

export async function submitSettle(body: {
  tableId: string
  boardHash: string
  winner: string
  eliminated: boolean[]
  reason: number
}): Promise<{ ok: boolean; txHash?: string; celoscan?: string; error?: string }> {
  try {
    const r = await fetch(`${ESCROW_API}/submit-settle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const j = (await r.json()) as { ok?: boolean; txHash?: string; celoscan?: string; error?: string }
    if (!r.ok || !j.ok) return { ok: false, error: j.error || `HTTP ${r.status}` }
    return { ok: true, txHash: j.txHash, celoscan: j.celoscan }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
}

export function tableIdLabel(label: string): string {
  // browser SHA-256 as bytes32 hex — server accepts any bytes32; demo uses keccak on scripts.
  // For UI we ask the server path that accepts our boardHash; tableId from crypto random.
  return label
}

export async function randomTableId(): Promise<`0x${string}`> {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return ('0x' + [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')) as `0x${string}`
}
