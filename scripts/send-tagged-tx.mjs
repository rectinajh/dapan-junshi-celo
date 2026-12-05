#!/usr/bin/env node
/**
 * 向 PayTo 发送一笔极小 CELO（或 calldata 空转）并附加 attribution tag。
 * 用于验证「每笔计分交易都打 tag」。雇佣费建议走 USDT transfer + tag，见 hire 流程。
 *
 *   PRIVATE_KEY=0x... ATTRIBUTION_TAG=... X402_PAYTO=0x... node scripts/send-tagged-tx.mjs
 */
import { createWalletClient, createPublicClient, http, parseEther } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { celo } from 'viem/chains'

const key = process.env.PRIVATE_KEY
const tag = process.env.ATTRIBUTION_TAG || ''
const to = process.env.X402_PAYTO
if (!key || !to) {
  console.error('PRIVATE_KEY and X402_PAYTO required')
  process.exit(1)
}
if (!tag) console.warn('WARNING: ATTRIBUTION_TAG empty — tx will NOT count on Loops')

const account = privateKeyToAccount(/** @type {`0x${string}`} */ (key))
const publicClient = createPublicClient({ chain: celo, transport: http(process.env.CELO_RPC_URL || 'https://forno.celo.org') })
const walletClient = createWalletClient({ account, chain: celo, transport: http(process.env.CELO_RPC_URL || 'https://forno.celo.org') })

const suffix = tag ? (tag.startsWith('0x') ? tag.slice(2) : tag) : ''
const data = /** @type {`0x${string}`} */ ('0x' + suffix)

const hash = await walletClient.sendTransaction({
  to: /** @type {`0x${string}`} */ (to),
  value: parseEther(process.env.TIP_CELO || '0.0001'),
  data: suffix ? data : undefined,
  account,
  chain: celo,
})
console.log('tx', hash)
const receipt = await publicClient.waitForTransactionReceipt({ hash })
console.log('status', receipt.status)
console.log('celoscan', `https://celoscan.io/tx/${hash}`)
