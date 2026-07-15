// What the SSE stream sends (bigints are serialized as strings by the monitor).
export interface MetricsMsg {
  ts: number;
  l2Block: string;
  l1Block: string | null;
  l1BaseFeeWei: string;
  l2GasPriceWei: string;
  gasUsed: string;
  gasLimit: string;
  blockFill: number;
  l1GasForSampleTx: string | null;
}

// A charting-friendly point (numbers, human units).
export interface Point {
  ts: number;
  l2Block: number;
  l1Block: number | null;
  gasPriceGwei: number;
  baseFeeGwei: number;
  gasUsedMgas: number;
  l1GasForSampleTx: number | null;
}

export function toPoint(m: MetricsMsg): Point {
  return {
    ts: m.ts,
    l2Block: Number(m.l2Block),
    l1Block: m.l1Block === null ? null : Number(m.l1Block),
    gasPriceGwei: Number(m.l2GasPriceWei) / 1e9,
    baseFeeGwei: Number(m.l1BaseFeeWei) / 1e9,
    gasUsedMgas: Number(m.gasUsed) / 1e6,
    l1GasForSampleTx:
      m.l1GasForSampleTx === null ? null : Number(m.l1GasForSampleTx),
  };
}
