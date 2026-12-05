#!/usr/bin/env node
/**
 * 向 PayTo 发送一笔极小 CELO，并经 @celo/attribution-tags 打标。
 *
 *   PRIVATE_KEY=0x… ATTRIBUTION_TAG=… X402_PAYTO=0x… node scripts/send-tagged-tx.mjs
 */
import { parseEther } from 'viem'
import { makeClients } from './with-attribution.mjs'

const to = process.env.X402_PAYTO
if (!to) {
  console.error('X402_PAYTO required')
  process.exit(1)
}

const { publicClient, walletClient } = makeClients()
const hash = await walletClient.sendTransaction({
  to: /** @type {`0x${string}`} */ (to),
  value: parseEther(process.env.TIP_CELO || '0.0001'),
})
console.log('tx', hash)
const receipt = await publicClient.waitForTransactionReceipt({ hash })
console.log('status', receipt.status)
console.log('celoscan', `https://celoscan.io/tx/${hash}`)
