#!/usr/bin/env node
/**
 * Mainnet demo: open → deposit×3 (same EOA, three seats) → settle (auto)
 * then open over-limit table → settle → approveSettlement.
 *
 *   set -a && source .env && set +a
 *   ESCROW_ADDRESS=0x… node scripts/escrow-demo.mjs
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseEther, keccak256, toBytes } from 'viem'
import {
  makeClients,
  ESCROW_ABI,
  tableIdFromLabel,
  signSettle,
  encodeFunctionData,
  privateKeyToAccount,
  loadKey,
  celo,
} from './escrow-lib.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const addrFile = join(root, 'docs/escrow-address.json')
const escrow =
  process.env.ESCROW_ADDRESS ||
  (existsSync(addrFile) ? JSON.parse(readFileSync(addrFile, 'utf8')).address : '')
if (!escrow) {
  console.error('ESCROW_ADDRESS or docs/escrow-address.json required')
  process.exit(1)
}

const { account, publicClient, walletClient } = makeClients()
const oracleAccount = privateKeyToAccount(loadKey()) // same key = owner+oracle for demo
const me = account.address
const commissionRecipient = process.env.X402_PAYTO || me

const stakeAuto = parseEther(process.env.ESCROW_STAKE_AUTO || '0.01')
const stakeOver = parseEther(process.env.ESCROW_STAKE_OVER || '0.02')
const autoLimitLow = parseEther(process.env.ESCROW_AUTO_LIMIT || '0.05') // pot 0.06 > 0.05

async function send(fn, args, value) {
  const data = encodeFunctionData({ abi: ESCROW_ABI, functionName: fn, args })
  const hash = await walletClient.sendTransaction({
    to: /** @type {`0x${string}`} */ (escrow),
    data,
    value: value || 0n,
    account,
    chain: celo,
  })
  const receipt = await publicClient.waitForTransactionReceipt({ hash })
  if (receipt.status !== 'success') throw new Error(`${fn} failed ${hash}`)
  return hash
}

async function runTable({ label, stake, autoLimit, commissionBps, needApprove }) {
  const tableId = tableIdFromLabel(`${label}-${Date.now()}`)
  console.log('\n==', label, 'tableId', tableId)

  const openTx = await send('openTable', [
    tableId,
    [me, me, me],
    stake,
    autoLimit,
    commissionBps,
    commissionRecipient,
  ])
  console.log('openTx', openTx)

  for (let seat = 0; seat < 3; seat++) {
    const dep = await send('deposit', [tableId, seat], stake)
    console.log('deposit seat', seat, dep)
  }

  const boardHash = keccak256(toBytes(`board:${label}`))
  const winner = me
  const eliminated = /** @type {[boolean, boolean, boolean]} */ ([false, true, true])
  const reason = 0 // Endgame
  const deadline = BigInt(Math.floor(Date.now() / 1000) + 3600)
  const sig = await signSettle({
    escrow: /** @type {`0x${string}`} */ (escrow),
    oracleAccount,
    tableId,
    boardHash,
    winner,
    eliminated,
    reason,
    deadline,
  })

  const settleTx = await send('settle', [tableId, boardHash, winner, eliminated, reason, deadline, sig])
  console.log('settleTx', settleTx)

  let approveTx = null
  if (needApprove) {
    approveTx = await send('approveSettlement', [tableId])
    console.log('approveTx', approveTx)
  }

  return {
    label,
    tableId,
    stake: stake.toString(),
    autoLimit: autoLimit.toString(),
    commissionBps,
    openTx,
    settleTx,
    approveTx,
    boardHash,
    winner,
    eliminated,
    reason: 'endgame',
  }
}

const auto = await runTable({
  label: 'auto-commission',
  stake: stakeAuto,
  autoLimit: parseEther('1'), // high → auto pay
  commissionBps: 500,
  needApprove: false,
})

const over = await runTable({
  label: 'over-limit',
  stake: stakeOver,
  autoLimit: autoLimitLow,
  commissionBps: 0,
  needApprove: true,
})

const evidence = {
  chainId: 42220,
  escrow,
  token: 'native-CELO',
  owner: me,
  oracle: me,
  commissionRecipient,
  autoSettle: auto,
  overLimitApprove: over,
  celoscanContract: `https://celoscan.io/address/${escrow}`,
  notes:
    'Same EOA occupies three seats for demo. Auto path pays 5% commission to PayTo. Over-limit path requires owner approveSettlement.',
  at: new Date().toISOString(),
}

writeFileSync(join(root, 'docs/escrow-evidence.json'), JSON.stringify(evidence, null, 2) + '\n')
console.log('\nDONE wrote docs/escrow-evidence.json')
console.log(
  JSON.stringify(
    {
      escrow,
      autoSettleTx: auto.settleTx,
      overLimitSettleTx: over.settleTx,
      approveTx: over.approveTx,
    },
    null,
    2,
  ),
)
