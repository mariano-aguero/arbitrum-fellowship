/** Truncate an address for display: 0x1234…abcd. */
export function short(address?: string) {
  return address ? `${address.slice(0, 6)}…${address.slice(-4)}` : "";
}
