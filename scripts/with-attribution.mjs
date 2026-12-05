/**
 * 构建带 Loops attribution tag 的 viem wallet client（Celo mainnet）。
 * 用法见 send-tagged-tx.mjs / register-8004.mjs。
 */
import { createWalletClient, createPublicClient, http } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { celo } from 'viem/chains'
import { withAttribution } from '@celo/attribution-tags'

export function makeClients() {
  let key = process.env.PRIVATE_KEY || ''
  const tag = process.env.ATTRIBUTION_TAG
  if (!key) throw new Error('PRIVATE_KEY required')
  if (!key.startsWith('0x')) key = '0x' + key
  if (!tag) console.warn('ATTRIBUTION_TAG empty — txs will NOT count on Loops')

  const account = privateKeyToAccount(/** @type {`0x${string}`} */ (key))
  const transport = http(process.env.CELO_RPC_URL || 'https://forno.celo.org')
  const publicClient = createPublicClient({ chain: celo, transport })
  let walletClient = createWalletClient({ account, chain: celo, transport })
  if (tag) walletClient = walletClient.extend(withAttribution(tag))
  return { account, publicClient, walletClient, tag }
}
