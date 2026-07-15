# 02 - Nitro Chain Monitor

A monitoring tool that polls Arbitrum chain metrics from **precompiles + RPC** and
shows how L2 blocks, gas prices, and gas usage behave **before / during / after**
a transaction workload. Runs against a local **Nitro testnode** or **Arbitrum Sepolia**.

Output goes to three places at once: a **live terminal panel**, a **CSV** (`data/`),
and an optional **web dashboard** with live charts.

## How it works

Two independent pieces, with the chain in the middle as their only contact point:
the **workload** makes noise on the chain, and the **monitor** watches it. Every
couple of seconds the monitor asks the L2 node for its metrics and pushes the
snapshot to the terminal, the CSV, and the browser.

![How it works](docs/how-it-works.svg)

## What it reads

| Metric | Source |
|---|---|
| L2 block number | `ArbSys(0x64).arbBlockNumber()` |
| L1 block number | `eth_blockNumber` (L1 node) |
| L1 base fee estimate | `ArbGasInfo(0x6C).getL1BaseFeeEstimate()` |
| L2 min gas price | `ArbGasInfo(0x6C).getMinimumGasPrice()` |
| gas used / block fill | `gasUsed`, `gasLimit` of the latest L2 block |
| L1 gas per tx *(bonus)* | `NodeInterface(0xC8).gasEstimateL1Component()` |

All precompiles are read via `eth_call` against the L2 node.

## Prerequisites

- **Docker** (for the Nitro testnode)
- Node.js >= 20
- [Foundry](https://book.getfoundry.sh) (`cast`) — handy for checking balances (optional)

## Setup

```bash
npm install
cp .env.example .env   # tweak RPCs / interval / workload key if needed

# the web dashboard is a Vite + React + TS app — install & build it once
npm --prefix dashboard install
npm --prefix dashboard run build
```

## 1. Start the Nitro testnode

```bash
git clone --recurse-submodules https://github.com/OffchainLabs/nitro-testnode.git
cd nitro-testnode
./test-node.bash --init --detach
```

First run builds/pulls images and can take several minutes. It exposes **L1 on
`:8545`** and **L2 on `:8547`**.

> If you already run Redis locally, the testnode's redis container fails to bind
> port `6379` and the script exits non-zero — but the **sequencer and L1 nodes
> still come up** and the RPCs work, which is all this monitor needs.

Verify:

```bash
cast block-number --rpc-url http://localhost:8545   # L1
cast block-number --rpc-url http://localhost:8547   # L2
```

## 2. Run the monitor

```bash
npm run monitor   # testnode: live terminal panel + CSV + dashboard at http://localhost:3030
```

The terminal panel refreshes every 2s; every snapshot is appended to
`data/metrics-testnode.csv`; open http://localhost:3030 for the live React
dashboard (charts via Recharts). The monitor serves the pre-built dashboard and
streams metrics to it over SSE.

To edit the dashboard live, run `npm --prefix dashboard run dev` (Vite on
`:5173`, hot-reload); it proxies `/events` to the monitor on `:3030`.
Drop the dashboard entirely with `npx tsx src/index.ts` (no `--dashboard`).

The dashboard also works standalone: if nothing answers on `/events` (say, a
static deploy on Vercel), it falls back to polling Arbitrum Sepolia directly
from the browser. The RPCs it uses can be overridden at build time with
`VITE_SEPOLIA_RPC_URL` and `VITE_SEPOLIA_L1_RPC_URL`.

## 3. Generate load

In another terminal, while the monitor runs:

```bash
npm run workload -- --bursts 6 --per-burst 40 --iterations 1500
```

`GasBurner` is a tiny example contract written just for this exercise: its only
job is to waste gas on demand, so the monitor has real activity to measure. The
script deploys it and sends bursts of `burn()` calls (each hashes in a loop to
consume gas). Flags: `--bursts`, `--per-burst`, `--iterations`, `--pause`
(ms between bursts).

The recommended run: start the monitor, let it idle a few seconds (**baseline**),
run the workload (**load**), then let it settle (**after**). The CSV then shows all
three phases.

## 4. Compare against Arbitrum Sepolia (bonus)

```bash
npm run monitor:sepolia   # same metrics + dashboard, live Arbitrum Sepolia, separate CSV
```

On Sepolia the L1 block comes from Ethereum Sepolia (its parent chain) via a
public RPC. To run testnode and Sepolia monitors at the same time, give the
second a different dashboard port: `DASHBOARD_PORT=3031 npm run monitor:sepolia`.

## What I observed

I ran the recipe above and watched `gasUsed` per L2 block:

```
idle    →  ~0.45 Mgas per block   (whatever was last mined; blocks stall)
load    →  22–27 Mgas per block   (the burn() bursts fill blocks)
after   →  0 Mgas                 (empty blocks again)
```

A few things stood out:

- **"Block fill" is useless on Arbitrum.** The brief asks for `gasUsed/gasLimit`,
  but the nominal gas limit is `2^50` (≈ 1.13e15), so the ratio reads ~0.00% even
  with blocks at 27 Mgas. I still report it, but the number that actually tells
  the story is raw `gasUsed`.
- **The chain is lazy when idle.** With no transactions it barely produces blocks;
  the moment the bursts land, blocks come out back-to-back to absorb them. You can
  see the L2 block counter speed up on the dashboard.
- **The gas price didn't flinch.** It stayed at the testnode's 0.1 gwei minimum
  through the whole run. Arbitrum only raises the L2 gas price when blocks stay
  busy for a sustained stretch — a few short bursts don't come close, so the
  price never moved.
- **The L1 component is free on the testnode, real on Sepolia.**
  `NodeInterface.gasEstimateL1Component` returns 0 locally because the testnode's
  L1 base fee is ~0. Pointing the same monitor at Arbitrum Sepolia, the call
  returns ~3,800 gas for a transfer-sized tx — that's the cost of publishing the
  transaction's data to the parent chain, which is most of what you actually pay
  on a real Arbitrum chain.

## Structure

```
02-nitro-chain-monitor/
├── src/
│   ├── config.ts        # targets (testnode / sepolia), RPCs, interval
│   ├── clients.ts       # viem clients
│   ├── precompiles.ts   # ArbSys / ArbGasInfo / NodeInterface ABIs + addresses
│   ├── snapshot.ts      # reads all metrics into one Metrics object
│   ├── monitor.ts       # reads every 2s, fans out to the outputs
│   ├── outputs/         # console panel · CSV writer · web server (SSE)
│   ├── gasBurner.ts     # example gas-wasting contract (bytecode + ABI)
│   ├── workload.ts      # deploy GasBurner + send tx bursts
│   └── index.ts         # CLI entry
├── dashboard/           # Vite + React + TS dashboard (Recharts, consumes the SSE stream)
└── data/                # CSV output (gitignored)
```
