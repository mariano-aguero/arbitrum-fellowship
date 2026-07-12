/** Number with thousands separators and up to `decimals` decimals. */
export function fmt(n: number, decimals = 2): string {
  return n.toLocaleString(undefined, { maximumFractionDigits: decimals });
}

/** HH:MM:SS from an epoch-ms timestamp. */
export function time(t: number): string {
  return new Date(t).toLocaleTimeString();
}
