import type { Metrics } from "../snapshot.js";
import { bar, gwei } from "../utils.js";

// The gas-used bar is full at this much gas (a busy testnode block is ~25M).
const GAS_BAR_MAX = 30_000_000;

export function makeConsoleOutput(label: string) {
  return (m: Metrics) => {
    if (process.stdout.isTTY) console.clear();

    const time = new Date(m.ts).toLocaleTimeString();
    const mgas = Number(m.gasUsed) / 1e6;
    const fillPct = (m.blockFill * 100).toFixed(2);
    const lines = [
      `${label} · ${time}`,
      "─".repeat(52),
      ` L2 block      ${m.l2Block.toLocaleString()}`,
      ` L1 block      ${m.l1Block === null ? "n/a" : m.l1Block.toLocaleString()}`,
      ` L2 gas price  ${gwei(m.l2GasPriceWei)}`,
      ` L1 base fee   ${gwei(m.l1BaseFeeWei)}`,
      ` gas used      ${bar(Number(m.gasUsed) / GAS_BAR_MAX)} ${mgas.toFixed(2)} Mgas`,
      ` block fill    ${fillPct}%  (gasUsed/gasLimit, ~0 on Arbitrum's huge limit)`,
      ` L1 gas/tx     ${m.l1GasForSampleTx === null ? "n/a" : `${m.l1GasForSampleTx.toLocaleString()} gas (sample tx)`}`,
      "─".repeat(52),
    ];
    process.stdout.write(lines.join("\n") + "\n");
  };
}
