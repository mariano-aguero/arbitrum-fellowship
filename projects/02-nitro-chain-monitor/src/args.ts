// Tiny CLI flag parsing shared by the monitor and workload entry points.

export function flag(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i !== -1 ? process.argv[i + 1] : undefined;
}

export function hasFlag(name: string): boolean {
  return process.argv.includes(name);
}

export function numFlag(name: string, fallback: number): number {
  const v = flag(name);
  return v !== undefined ? Number(v) : fallback;
}
