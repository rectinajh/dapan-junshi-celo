/** 雇佣闸门：付款成功才解锁坐镇。计分以 Celo 主网 + attribution tag 为准。 */

import {
  createWalletClient,
  createPublicClient,
  custom,
  http,
  parseEther,
  parseUnits,
  formatUnits,
  type Hex,
} from 'viem'
import { celo } from 'viem/chains'
import { withAttribution } from '@celo/attribution-tags'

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
  tipCelo?: string
  usdt: string
  selfVerified: boolean
  allowDemo: boolean
  attributionTag?: string | null
  attributionTagPresent: boolean
  agentId?: string
}

const ERC20_ABI = [
  {
    type: 'function',
    name: 'balanceOf',
    stateMutability: 'view',
    inputs: [{ name: 'account', type: 'address' }],
    outputs: [{ type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'transfer',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'to', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [{ type: 'bool' }],
  },
] as const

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
    const r = await fetch(`${HIRE_API}/demo-unlock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    })
    const j = (await r.json()) as { ok?: boolean; error?: string; receipt?: string }
    if (!r.ok || !j.ok) return { ok: false, error: j.error || `HTTP ${r.status}` }
    saveHire({ hired: true, demo: true, txHash: j.receipt || 'demo', checkedAt: Date.now() })
    return { ok: true }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
}

function ethereum() {
  const e = (window as unknown as { ethereum?: { request: (args: { method: string; params?: unknown[] }) => Promise<unknown> } })
    .ethereum
  if (!e) throw new Error('No wallet found — install MetaMask / MiniPay / Rabby')
  return e
}

async function ensureCelo(provider: ReturnType<typeof ethereum>) {
  const chainId = (await provider.request({ method: 'eth_chainId' })) as string
  if (Number.parseInt(chainId, 16) === 42220) return
  try {
    await provider.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: '0xa4ec' }],
    })
  } catch (e) {
    const err = e as { code?: number }
    if (err?.code !== 4902) throw e
    await provider.request({
      method: 'wallet_addEthereumChain',
      params: [
        {
          chainId: '0xa4ec',
          chainName: 'Celo',
          nativeCurrency: { name: 'CELO', symbol: 'CELO', decimals: 18 },
          rpcUrls: ['https://forno.celo.org'],
          blockExplorerUrls: ['https://celoscan.io'],
        },
      ],
    })
  }
}

/**
 * One-click hire: connect wallet → tagged USDT (preferred) or tagged CELO → verify.
 * USDT is preferred because PayTo may be EIP-7702 delegated (native+calldata can revert).
 */
export async function payHireWithWallet(cfg: HireConfig): Promise<{
  ok: boolean
  txHash?: string
  payer?: string
  error?: string
  method?: 'usdt' | 'celo'
}> {
  try {
    if (!cfg.payTo) return { ok: false, error: 'PayTo not configured' }
    if (!cfg.selfVerified) return { ok: false, error: 'Counselor not Self-verified yet' }
    const tag = cfg.attributionTag || ''
    if (!tag) return { ok: false, error: 'Attribution tag missing on server' }

    const provider = ethereum()
    await ensureCelo(provider)
    const accounts = (await provider.request({ method: 'eth_requestAccounts' })) as string[]
    const account = accounts[0] as `0x${string}` | undefined
    if (!account) return { ok: false, error: 'Wallet returned no account' }

    if (account.toLowerCase() === cfg.payTo.toLowerCase()) {
      return {
        ok: false,
        error: 'Use a different wallet than PayTo — self-pay does not score',
      }
    }

    const wallet = createWalletClient({
      account,
      chain: celo,
      transport: custom(provider),
    }).extend(withAttribution(tag))

    const publicClient = createPublicClient({
      chain: celo,
      transport: http('https://forno.celo.org'),
    })

    const usdt = cfg.usdt as `0x${string}`
    const payTo = cfg.payTo as `0x${string}`
    const price = cfg.priceUsdt || '0.01'
    const amount = parseUnits(price, 6)
    const usdtBal = await publicClient.readContract({
      address: usdt,
      abi: ERC20_ABI,
      functionName: 'balanceOf',
      args: [account],
    })

    let hash: Hex
    let method: 'usdt' | 'celo'

    if (usdtBal >= amount) {
      hash = await wallet.writeContract({
        address: usdt,
        abi: ERC20_ABI,
        functionName: 'transfer',
        args: [payTo, amount],
        account,
        chain: celo,
      })
      method = 'usdt'
    } else {
      // Fallback: tiny tagged CELO. May fail if PayTo is a 7702 account that rejects calldata.
      const tip = parseEther(cfg.tipCelo || '0.0001')
      try {
        hash = await wallet.sendTransaction({
          account,
          chain: celo,
          to: payTo,
          value: tip,
        })
        method = 'celo'
      } catch {
        return {
          ok: false,
          error: `Need ~${price} USDT on Celo (you have ${formatUnits(usdtBal, 6)}). Swap CELO→USDT first — tagged CELO tip to PayTo fails under EIP-7702.`,
        }
      }
    }

    // Wait a beat then verify via hire-proxy
    await publicClient.waitForTransactionReceipt({ hash })
    const verified = await verifyHire(hash)
    if (!verified.ok) {
      return { ok: false, txHash: hash, payer: account, method, error: verified.error || 'verify failed' }
    }

    saveHire({
      hired: true,
      demo: false,
      txHash: hash,
      payer: verified.payer || account,
      checkedAt: Date.now(),
    })
    return { ok: true, txHash: hash, payer: verified.payer || account, method }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    if (/rejected|denied|cancel/i.test(msg)) return { ok: false, error: 'Payment cancelled in wallet' }
    return { ok: false, error: msg.slice(0, 220) }
  }
}
