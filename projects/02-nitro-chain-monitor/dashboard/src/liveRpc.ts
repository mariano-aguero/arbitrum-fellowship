import { createPublicClient, http } from "viem";
import type { MetricsMsg } from "./types";

// The same reads the monitor does, but straight from the browser. This kicks
// in when nothing answers on /events (e.g. a static preview deploy with no
// monitor behind it): the dashboard polls Arbitrum Sepolia and its parent
// chain directly, read-only.

const L2_RPC =
  import.meta.env.VITE_SEPOLIA_RPC_URL ??
  "https://sepolia-rollup.arbitrum.io/rpc";
const L1_RPC =
  import.meta.env.VITE_SEPOLIA_L1_RPC_URL ??
  "https://ethereum-sepolia-rpc.publicnode.com";

export const LIVE_LABEL = "Arbitrum Sepolia (direct RPC)";

const ARB_SYS = "0x0000000000000000000000000000000000000064" as const;
const ARB_GAS_INFO = "0x000000000000000000000000000000000000006C" as const;
const NODE_INTERFACE = "0x00000000000000000000000000000000000000C8" as const;

const arbSysAbi = [
  {
    type: "function",
    name: "arbBlockNumber",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
] as const;

const arbGasInfoAbi = [
  {
    type: "function",
    name: "getL1BaseFeeEstimate",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "getMinimumGasPrice",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
] as const;

const nodeInterfaceAbi = [
  {
    type: "function",
    name: "gasEstimateL1Component",
    stateMutability: "view",
    inputs: [
      { name: "to", type: "address" },
      { name: "contractCreation", type: "bool" },
      { name: "data", type: "bytes" },
    ],
    outputs: [
      { name: "gasEstimateForL1", type: "uint64" },
      { name: "baseFee", type: "uint256" },
      { name: "l1BaseFeeEstimate", type: "uint256" },
    ],
  },
] as const;

// Sized like an ERC-20 transfer, same sample tx the monitor uses.
const SAMPLE_TX = {
  to: "0x000000000000000000000000000000000000dEaD",
  data: `0xa9059cbb${"00".repeat(64)}`,
} as const;

/** Polls the chain directly and feeds MetricsMsg snapshots. Returns a stop function. */
export function startLiveRpc(
  onMsg: (m: MetricsMsg) => void,
  intervalMs = 4000,
): () => void {
  const l2 = createPublicClient({ transport: http(L2_RPC) });
  const l1 = createPublicClient({ transport: http(L1_RPC) });

  let stopped = false;

  async function poll() {
    try {
      const [l2Block, l1BaseFeeWei, l2GasPriceWei, latest, l1Block, l1Gas] =
        await Promise.all([
          l2.readContract({ address: ARB_SYS, abi: arbSysAbi, functionName: "arbBlockNumber" }),
          l2.readContract({ address: ARB_GAS_INFO, abi: arbGasInfoAbi, functionName: "getL1BaseFeeEstimate" }),
          l2.readContract({ address: ARB_GAS_INFO, abi: arbGasInfoAbi, functionName: "getMinimumGasPrice" }),
          l2.getBlock({ blockTag: "latest" }),
          l1.getBlockNumber(),
          l2
            .readContract({
              address: NODE_INTERFACE,
              abi: nodeInterfaceAbi,
              functionName: "gasEstimateL1Component",
              args: [SAMPLE_TX.to, false, SAMPLE_TX.data],
            })
            .then(([gasForL1]) => gasForL1)
            .catch(() => null),
        ]);
      if (stopped) return;

      const { gasUsed, gasLimit } = latest;
      onMsg({
        ts: Date.now(),
        l2Block: l2Block.toString(),
        l1Block: l1Block.toString(),
        l1BaseFeeWei: l1BaseFeeWei.toString(),
        l2GasPriceWei: l2GasPriceWei.toString(),
        gasUsed: gasUsed.toString(),
        gasLimit: gasLimit.toString(),
        blockFill: gasLimit > 0n ? Number(gasUsed) / Number(gasLimit) : 0,
        l1GasForSampleTx: l1Gas === null ? null : l1Gas.toString(),
      });
    } catch {
      // transient RPC hiccup, the next tick retries
    }
  }

  poll();
  const timer = setInterval(poll, intervalMs);
  return () => {
    stopped = true;
    clearInterval(timer);
  };
}
