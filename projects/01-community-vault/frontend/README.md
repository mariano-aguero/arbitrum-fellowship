# Community Vault Frontend

Next.js + wagmi + viem dApp for the `CommunityVault` contract: campaign status card (goal / raised / countdown), contribute flow, refund flow, and an owner panel (withdraw, pause/unpause).

## Prerequisites

- Node.js >= 18
- A local node with the vault deployed, see the parent [README](../README.md)
- A browser wallet (MetaMask) with the local network added (`http://127.0.0.1:8545`, chain id `31337`)

## Run

```bash
npm install
cp .env.local.example .env.local   # set the proxy address if it differs
npm run dev
```

Open http://localhost:3000.

The app targets the local node (Anvil / Hardhat, chain id 31337) and Arbitrum Sepolia. If no `NEXT_PUBLIC_VAULT_ADDRESS` is set, it defaults to the deterministic proxy address of the first deploy on a fresh Anvil node.

## Deploy to Vercel

This is a static, client-only dApp, so any Next.js host works; Vercel is zero-config. Two settings matter:

1. **Root Directory** — set it to `projects/01-community-vault/frontend` (this is a monorepo; Vercel needs the frontend subdir).
2. **Environment variables** (`NEXT_PUBLIC_*` are read at build time) — point the build at the live Arbitrum Sepolia deployment:

   ```
   NEXT_PUBLIC_VAULT_ADDRESS=0x802685f0183C706F8653D8612241ab0eb0C0Ca23
   NEXT_PUBLIC_CHAIN_ID=421614
   ```

   Optionally set `NEXT_PUBLIC_ARBITRUM_SEPOLIA_RPC_URL` to a private RPC (Alchemy/Infura) if the public endpoint rate-limits.

Connect the repo, apply those two settings, and every push builds and deploys.

## Quick local walkthrough

1. `anvil` in one terminal; deploy from `../foundry` (see parent README).
2. Import one of Anvil's funded private keys into MetaMask and switch to the local network.
3. Contribute some ETH, your CVT receipt balance updates in the status card.
4. To exercise the refund flow, let the deadline pass on the local node:
   `cast rpc evm_increaseTime 604800 --rpc-url http://127.0.0.1:8545 && cast rpc evm_mine --rpc-url http://127.0.0.1:8545`
   then hit **Refund** (enabled while the goal was not met).
5. The deployer account sees the **Owner panel**: withdraw once the goal is met, pause/unpause contributions. Pausing never blocks refunds.
