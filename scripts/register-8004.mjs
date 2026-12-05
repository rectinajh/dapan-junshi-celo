#!/usr/bin/env node
/**
 * Celo mainnet ERC-8004 Identity Registry 注册（带 attribution tag）。
 *
 *   PRIVATE_KEY=0x… ATTRIBUTION_TAG=… \
 *   AGENT_URI=https://www.sanguoxiangqi.cn/celo-junshi/agent.json \
 *   node scripts/register-8004.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseEventLogs, encodeFunctionData } from 'viem'
import { makeClients } from './with-attribution.mjs'

const IDENTITY = '0x8004A169FB4a3325136EB29fA0ceB6D2e539a432'
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const uri = process.env.AGENT_URI || 'https://www.sanguoxiangqi.cn/celo-junshi/agent.json'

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

const { publicClient, walletClient } = makeClients()
const data = encodeFunctionData({ abi, functionName: 'register', args: [uri] })
const hash = await walletClient.sendTransaction({
  to: IDENTITY,
  data,
})
console.log('tx', hash)
const receipt = await publicClient.waitForTransactionReceipt({ hash })
const [ev] = parseEventLogs({ abi, eventName: 'Registered', logs: receipt.logs })
const agentId = ev?.args?.agentId?.toString()
console.log('agentId', agentId)
console.log('celoscan', `https://celoscan.io/tx/${hash}`)

const agentPath = join(root, 'agent/agent.json')
const agent = JSON.parse(readFileSync(agentPath, 'utf8'))
agent.registrations = [
  {
    agentId: Number(agentId),
    agentRegistry: `eip155:42220:${IDENTITY}`,
  },
]
writeFileSync(agentPath, JSON.stringify(agent, null, 2) + '\n')
writeFileSync(join(root, 'web/public/agent.json'), JSON.stringify(agent, null, 2) + '\n')
console.log('updated', agentPath)
