import { appendFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { Metrics } from "../snapshot.js";

const HEADER =
  "ts,iso,l2Block,l1Block,l1BaseFeeWei,l2GasPriceWei,gasUsed,gasLimit,blockFill,l1GasForSampleTx\n";

/** Appends each snapshot as a timestamped CSV row. */
export function makeCsvOutput(filePath: string) {
  mkdirSync(dirname(filePath), { recursive: true });
  if (!existsSync(filePath)) writeFileSync(filePath, HEADER);

  return (m: Metrics) => {
    const row =
      [
        m.ts,
        new Date(m.ts).toISOString(),
        m.l2Block,
        m.l1Block ?? "",
        m.l1BaseFeeWei,
        m.l2GasPriceWei,
        m.gasUsed,
        m.gasLimit,
        m.blockFill.toFixed(6),
        m.l1GasForSampleTx ?? "",
      ].join(",") + "\n";
    appendFileSync(filePath, row);
  };
}
