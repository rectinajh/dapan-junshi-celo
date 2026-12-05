#!/usr/bin/env node
/**
 * Deploy DeskEscrow to Celo mainnet (native CELO stake by default).
 *
 *   set -a && source .env && set +a
 *   node scripts/deploy-escrow.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deployEscrow } from './escrow-lib.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const token = process.env.ESCROW_TOKEN || '0x0000000000000000000000000000000000000000'

const result = await deployEscrow({ token })
console.log(JSON.stringify(result, null, 2))
console.log('celoscan', `https://celoscan.io/address/${result.address}`)
console.log('deployTx', `https://celoscan.io/tx/${result.deployTx}`)

mkdirSync(join(root, 'docs'), { recursive: true })
writeFileSync(
  join(root, 'docs/escrow-address.json'),
  JSON.stringify(
    {
      chainId: 42220,
      token: token === '0x0000000000000000000000000000000000000000' ? 'native-CELO' : token,
      ...result,
      deployedAt: new Date().toISOString(),
    },
    null,
    2,
  ) + '\n',
)
console.log('wrote docs/escrow-address.json')
