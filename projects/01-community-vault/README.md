# 01 - Community Vault

A mini crowdfunding vault: it accepts ETH contributions until a deadline, mints its own ERC-20 (`CVT`) as a receipt (1 wei = 1 token), lets the owner withdraw everything if the funding goal is met, and lets token holders claim refunds if it is not.

Beyond the exercise brief, this implementation adds three production-style features: **UUPS upgradeability**, **pausability**, and a **React frontend** (see `frontend/`).

## Deployments

**Arbitrum Sepolia** (chain id `421614`):

| Contract | Address |
|---|---|
| Proxy (UUPS) | [`0x802685f0183C706F8653D8612241ab0eb0C0Ca23`](https://sepolia.arbiscan.io/address/0x802685f0183C706F8653D8612241ab0eb0C0Ca23) |
| Implementation | [`0x8DCbc32e0574eb51b626C16968fa0C167E21FF13`](https://sepolia.arbiscan.io/address/0x8DCbc32e0574eb51b626C16968fa0C167E21FF13#code) |
| Owner | `0x4e3400d5c364dC190135473d577f4085D4A3bdc0` |

Interact with the vault through the **proxy** address (linked to the implementation on Arbiscan). Verified source code: **https://sepolia.arbiscan.io/address/0x8DCbc32e0574eb51b626C16968fa0C167E21FF13#code**

## Contract Overview

| Function | Access | Description |
|---|---|---|
| `initialize(goal, deadline, owner)` | once (proxy) | Replaces the constructor (UUPS pattern) |
| `contribute()` payable | anyone, while Active (before deadline and goal), not paused | Mints CVT 1:1, tracks contribution, emits `ContributionReceived` |
| `withdraw()` | owner, goal met | Sends full balance to owner, emits `FundsWithdrawn` |
| `refund()` | any CVT holder, after deadline if goal not met | Burns full CVT balance, returns ETH 1:1, emits `RefundClaimed` |
| `getStatus()` | view | `Active` / `Successful` / `Failed` |
| `pause()` / `unpause()` | owner | Pauses **contributions only** |

### Design decisions

- **Token-as-claim refunds** (like ERC-4626 vaults or Juicebox): the refund right travels with the CVT token, not with the original contributor. Whoever holds CVT can refund; whoever transferred theirs away cannot. This closes the "sell your receipt AND claim the refund" double dip, and guarantees no ETH can get stuck: the invariant `contract balance == totalSupply()` holds at all times while funds are custodied. The `contributions` mapping is kept as historical data.
- **`refund()` is never pausable** and token transfers are never paused: the exit door stays open no matter what the owner does.
- **UUPS proxy** (ERC-1967): state lives in the proxy; `goal`/`deadline` are set in `initialize`. Only the owner can authorize upgrades.
- **Checks-effects-interactions + ReentrancyGuard**: state is burned/zeroed before any ETH leaves; a reentrancy test with a malicious contract verifies the guard.

## Quick Start with Docker

The fastest way to see the whole thing running. Brings up a local node, deploys
the contract, and serves the frontend — no local Foundry/Node needed:

```bash
docker compose up
```

- Frontend: http://localhost:3000
- Local node (anvil): http://127.0.0.1:8545 (chain id 31337)

The deploy runs automatically and lands the proxy at the deterministic address
the frontend defaults to. Point MetaMask at `http://127.0.0.1:8545` and import
one of anvil's printed test keys to interact. `docker compose down` tears it down.

Notes:

- Each `docker compose up` starts a **fresh anvil chain** (block 0, reset
  nonces). If MetaMask has txs cached from a previous session, use "Clear
  activity / reset account" to avoid a "nonce too high" error.
- After changing `frontend/package.json`, rebuild with `docker compose up --build`
  **and** `docker compose down -v` first — the anonymous `node_modules` volume
  otherwise keeps the old dependencies.

## Prerequisites (running natively)

- [Node.js](https://nodejs.org) >= 18 (for Hardhat and the frontend)
- [Foundry](https://book.getfoundry.sh/getting-started/installation) (for Foundry)

## Project Structure

```
01-community-vault/
├── foundry/                     # Foundry-based project
│   ├── src/CommunityVault.sol
│   ├── test/CommunityVault.t.sol            # 29 unit/fuzz tests
│   ├── test/CommunityVault.invariant.t.sol  # solvency invariants
│   └── script/DeployCommunityVault.s.sol
├── hardhat/                     # Hardhat-based project (TypeScript)
│   ├── contracts/CommunityVault.sol         # identical to foundry/src
│   ├── test/CommunityVault.test.ts          # 26 tests
│   └── scripts/deploy.ts                    # UUPS deploy via hardhat-upgrades
└── frontend/                    # Next.js + wagmi + viem dApp
```

---

## Foundry

### Setup

```bash
cd foundry
forge soldeer install
```

### Compile & Test

```bash
forge build
forge test          # 29 unit/fuzz tests + 2 invariants (128k randomized calls)
```

### Deploy Locally

Start Anvil in one terminal:

```bash
anvil
```

Deploy (implementation + ERC-1967 proxy) in another:

```bash
forge script script/DeployCommunityVault.s.sol \
  --rpc-url http://127.0.0.1:8545 \
  --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80 \
  --broadcast
```

Optional env vars (same names on both toolchains): `GOAL_ETH` in whole ether (default 10), `DURATION_DAYS` (default 7).

### Deploy to Arbitrum Sepolia (bonus)

```bash
forge script script/DeployCommunityVault.s.sol \
  --rpc-url arbitrum_sepolia \
  --private-key <YOUR_PRIVATE_KEY> \
  --broadcast \
  --verify \
  --verifier-url https://api-sepolia.arbiscan.io/api \
  --etherscan-api-key <YOUR_ARBISCAN_KEY>
```

Drop the last three lines to deploy without verifying.

---

## Hardhat

### Setup

```bash
cd hardhat
npm install
```

### Compile & Test

```bash
npx hardhat compile
npx hardhat test    # 26 tests including UUPS upgrade safety
```

### Deploy Locally

Start a local node in one terminal:

```bash
npx hardhat node
```

Deploy in another:

```bash
npm run deploy:localhost
```

### Deploy to Arbitrum Sepolia (bonus)

1. Copy the environment template and fill in your private key (and Arbiscan API key for verification):

```bash
cp .env.example .env
```

2. Deploy and verify. Pass the **proxy** address printed by the deploy script;
   the hardhat-upgrades plugin verifies the implementation and links the proxy
   on Arbiscan automatically:

```bash
npm run deploy:arbitrumSepolia
npx hardhat verify --network arbitrumSepolia <PROXY_ADDRESS>
```

> **Warning**: Never commit private keys. Use environment variables or a keystore for real deployments.

---

## Frontend

See [`frontend/README.md`](./frontend/README.md): Next.js + wagmi + viem dApp with campaign status, contribute/refund flows and an owner panel (withdraw, pause). Runs against the local node by default.

## Gas Notes (bonus)

`contribute()` measured via `forge test --gas-report`: ~90k gas (first contribution, two cold SSTOREs + mint). On Arbitrum the L2 execution gas is the same but the fee is dominated by L1 data posting; run the deploy + a contribution on Arbitrum Sepolia and compare the receipt's `gasUsed` and effective fee against the local run.
