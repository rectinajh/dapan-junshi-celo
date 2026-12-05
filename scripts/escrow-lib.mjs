#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  createPublicClient,
  createWalletClient,
  http,
  encodeDeployData,
  encodeFunctionData,
  decodeEventLog,
  keccak256,
  encodeAbiParameters,
  parseAbiParameters,
  concat,
  toBytes,
  hashTypedData,
} from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { celo } from 'viem/chains'
import { withAttribution } from '@celo/attribution-tags'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

export function loadArtifact() {
  return JSON.parse(readFileSync(join(root, 'scripts/DeskEscrow.artifact.json'), 'utf8'))
}

export function loadKey() {
  let key = process.env.PRIVATE_KEY || ''
  if (!key) throw new Error('PRIVATE_KEY required')
  if (!key.startsWith('0x')) key = '0x' + key
  return /** @type {`0x${string}`} */ (key)
}

export function makeClients() {
  const account = privateKeyToAccount(loadKey())
  const RPC = process.env.CELO_RPC_URL || 'https://rpc.ankr.com/celo'
  const publicClient = createPublicClient({ chain: celo, transport: http(RPC, { timeout: 90_000 }) })
  let walletClient = createWalletClient({
    account,
    chain: celo,
    transport: http(RPC, { timeout: 90_000 }),
  })
  const tag = process.env.ATTRIBUTION_TAG || ''
  if (tag) walletClient = walletClient.extend(withAttribution(tag))
  return { account, publicClient, walletClient, RPC }
}

export const ESCROW_ABI = loadArtifact().abi

export async function deployEscrow({ token = '0x0000000000000000000000000000000000000000', oracle }) {
  const { account, publicClient, walletClient } = makeClients()
  const art = loadArtifact()
  const oracleAddr = oracle || account.address
  const data = encodeDeployData({
    abi: art.abi,
    bytecode: /** @type {`0x${string}`} */ (art.bytecode.object),
    args: [token, oracleAddr],
  })
  const hash = await walletClient.sendTransaction({ data, account, chain: celo })
  const receipt = await publicClient.waitForTransactionReceipt({ hash })
  if (receipt.status !== 'success') throw new Error('deploy failed')
  return { address: receipt.contractAddress, deployTx: hash, oracle: oracleAddr, owner: account.address }
}

export function tableIdFromLabel(label) {
  return keccak256(toBytes(label))
}

/** EIP-712 settle signature (oracle key). */
export async function signSettle({
  escrow,
  oracleAccount,
  tableId,
  boardHash,
  winner,
  eliminated,
  reason,
  deadline,
  chainId = 42220,
}) {
  return oracleAccount.signTypedData({
    domain: {
      name: 'DeskEscrow',
      version: '1',
      chainId,
      verifyingContract: escrow,
    },
    types: {
      Settle: [
        { name: 'tableId', type: 'bytes32' },
        { name: 'boardHash', type: 'bytes32' },
        { name: 'winner', type: 'address' },
        { name: 'elim0', type: 'bool' },
        { name: 'elim1', type: 'bool' },
        { name: 'elim2', type: 'bool' },
        { name: 'reason', type: 'uint8' },
        { name: 'deadline', type: 'uint256' },
      ],
    },
    primaryType: 'Settle',
    message: {
      tableId,
      boardHash,
      winner,
      elim0: eliminated[0],
      elim1: eliminated[1],
      elim2: eliminated[2],
      reason,
      deadline,
    },
  })
}

export { encodeFunctionData, decodeEventLog, keccak256, celo, privateKeyToAccount }
