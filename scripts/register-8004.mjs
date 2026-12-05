#!/usr/bin/env node
/**
 * Celo mainnet ERC-8004 Identity Registry 注册。
 * 依赖：PRIVATE_KEY、可选 ATTRIBUTION_TAG、AGENT_URI（默认本仓 agent.json 的 HTTPS URL）
 *
 *   CELO_RPC_URL=https://forno.celo.org \
 *   PRIVATE_KEY=0x... \
 *   ATTRIBUTION_TAG=... \
 *   AGENT_URI=https://www.sanguoxiangqi.cn/celo-junshi/agent.json \
 *   node scripts/register-8004.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createWalletClient, createPublicClient, http, parseEventLogs, encodeFunctionData } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { celo } from 'viem/chains'

const IDENTITY = '0x8004A169FB4a3325136EB29fA0ceB6D2e539a432'
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const key = process.env.PRIVATE_KEY
const uri = process.env.AGENT_URI || 'https://www.sanguoxiangqi.cn/celo-junshi/agent.json'
const tag = process.env.ATTRIBUTION_TAG || ''

if (!key) {
  console.error('PRIVATE_KEY required')
  process.exit(1)
}

const abi = [
  {
    type: 'function',
    name: 'register',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'agentURI', type: 'string' }],
    outputs: [{ name: 'agentId', type: 'uint256' }],
  },
  {
    type: 'event',
    name: 'Registered',
    inputs: [
      { name: 'agentId', type: 'uint256', indexed: true },
      { name: 'agentURI', type: 'string' },
      { name: 'owner', type: 'address', indexed: true },
    ],
  },
]

const account = privateKeyToAccount(/** @type {`0x${string}`} */ (key))
const publicClient = createPublicClient({ chain: celo, transport: http(process.env.CELO_RPC_URL || 'https://forno.celo.org') })
const walletClient = createWalletClient({ account, chain: celo, transport: http(process.env.CELO_RPC_URL || 'https://forno.celo.org') })

let data = encodeFunctionData({ abi, functionName: 'register', args: [uri] })
if (tag) {
  const suffix = tag.startsWith('0x') ? tag.slice(2) : tag
  data = /** @type {`0x${string}`} */ (data + suffix.replace(/^0x/, ''))
}

const hash = await walletClient.sendTransaction({
  to: IDENTITY,
  data,
  account,
  chain: celo,
})
console.log('tx', hash)
const receipt = await publicClient.waitForTransactionReceipt({ hash })
const [ev] = parseEventLogs({ abi, eventName: 'Registered', logs: receipt.logs })
const agentId = ev?.args?.agentId?.toString()
console.log('agentId', agentId)

const agentPath = join(root, 'agent/agent.json')
const agent = JSON.parse(readFileSync(agentPath, 'utf8'))
agent.registrations = [
  {
    agentId: Number(agentId),
    agentRegistry: `eip155:42220:${IDENTITY}`,
  },
]
writeFileSync(agentPath, JSON.stringify(agent, null, 2) + '\n')
console.log('updated', agentPath)
