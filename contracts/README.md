# DeskEscrow (Foundry)

Three-seat table escrow for Counselor's Table on Celo.

```bash
forge test
forge build --extra-output-files abi
# copy artifact → ../scripts/DeskEscrow.artifact.json for Node deploy scripts
```

- `token == address(0)` → native CELO stakes (mainnet demo)
- Oracle EIP-712 `settle` → auto payout, or `PendingApproval` when pot > `autoLimit`
- Owner `approveSettlement` releases over-limit pots
- `commissionBps` cut to counselor PayTo on settle
