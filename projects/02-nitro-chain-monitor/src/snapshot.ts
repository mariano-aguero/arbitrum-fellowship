import type { Client } from "./clients.js";
import {
  ARB_GAS_INFO,
  ARB_SYS,
  NODE_INTERFACE,
  arbGasInfoAbi,
  arbSysAbi,
  nodeInterfaceAbi,
} from "./precompiles.js";

export interface Metrics {
  /** epoch milliseconds */
  ts: number;
  l2Block: bigint;
  /** null when there's no local L1 node (e.g. Sepolia target) */
  l1Block: bigint | null;
  l1BaseFeeWei: bigint;
  l2GasPriceWei: bigint;
  gasUsed: bigint;
  gasLimit: bigint;
  /** gasUsed / gasLimit of the latest L2 block, 0..1 */
  blockFill: number;
  /** NodeInterface's L1 gas estimate for a sample tx; null if the call fails */
  l1GasForSampleTx: bigint | null;
}

// Fake tx we feed to NodeInterface to see the L1 gas share. Sized like an
// ERC-20 transfer: 4-byte selector + 2 words.
const SAMPLE_TX = {
  to: "0x000000000000000000000000000000000000dEaD",
  data: `0xa9059cbb${"00".repeat(64)}`,
} as const;

async function estimateL1GasForSampleTx(l2: Client): Promise<bigint | null> {
  try {
    const [gasForL1] = await l2.readContract({
      address: NODE_INTERFACE,
      abi: nodeInterfaceAbi,
      functionName: "gasEstimateL1Component",
      args: [SAMPLE_TX.to, false, SAMPLE_TX.data],
    });
    return gasForL1;
  } catch {
    return null;
  }
}

// One poll: everything we track, read in one go.
export async function snapshot(l2: Client, l1?: Client): Promise<Metrics> {
  const [l2Block, l1BaseFeeWei, l2GasPriceWei, latest, l1GasForSampleTx] =
    await Promise.all([
      l2.readContract({ address: ARB_SYS, abi: arbSysAbi, functionName: "arbBlockNumber" }),
      l2.readContract({ address: ARB_GAS_INFO, abi: arbGasInfoAbi, functionName: "getL1BaseFeeEstimate" }),
      l2.readContract({ address: ARB_GAS_INFO, abi: arbGasInfoAbi, functionName: "getMinimumGasPrice" }),
      l2.getBlock({ blockTag: "latest" }),
      estimateL1GasForSampleTx(l2),
    ]);

  const l1Block = l1 ? await l1.getBlockNumber() : null;
  const { gasUsed, gasLimit } = latest;
  const blockFill = gasLimit > 0n ? Number(gasUsed) / Number(gasLimit) : 0;

  return {
    ts: Date.now(),
    l2Block,
    l1Block,
    l1BaseFeeWei,
    l2GasPriceWei,
    gasUsed,
    gasLimit,
    blockFill,
    l1GasForSampleTx,
  };
}
