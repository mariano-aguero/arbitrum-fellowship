import { formatGwei } from "viem";

// ████░░░░ style bar for a 0..1 fraction
export function bar(fraction: number, width = 20): string {
  const filled = Math.max(0, Math.min(width, Math.round(fraction * width)));
  return "█".repeat(filled) + "░".repeat(width - filled);
}

export function gwei(wei: bigint): string {
  return `${Number(formatGwei(wei)).toFixed(4)} gwei`;
}
