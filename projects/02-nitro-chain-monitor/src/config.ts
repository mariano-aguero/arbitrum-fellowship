// Load a local .env if there is one, otherwise just use process.env / defaults.
try {
  process.loadEnvFile();
} catch {
  // no .env, fine
}

export type TargetName = "testnode" | "sepolia";

export interface TargetConfig {
  name: TargetName;
  label: string;
  l2RpcUrl: string;
  // The parent L1 we read the L1 block from: the testnode runs its own geth;
  // for Sepolia it's Ethereum Sepolia (a public endpoint).
  l1RpcUrl?: string;
}

const TARGETS: Record<TargetName, TargetConfig> = {
  testnode: {
    name: "testnode",
    label: "Nitro testnode",
    l2RpcUrl: process.env.L2_RPC_URL ?? "http://localhost:8547",
    l1RpcUrl: process.env.L1_RPC_URL ?? "http://localhost:8545",
  },
  sepolia: {
    name: "sepolia",
    label: "Arbitrum Sepolia",
    l2RpcUrl: process.env.SEPOLIA_RPC_URL ?? "https://sepolia-rollup.arbitrum.io/rpc",
    l1RpcUrl: process.env.SEPOLIA_L1_RPC_URL ?? "https://ethereum-sepolia-rpc.publicnode.com",
  },
};

export function resolveTarget(name?: string): TargetConfig {
  const key = (name ?? process.env.TARGET ?? "testnode") as TargetName;
  const cfg = TARGETS[key];
  if (!cfg) throw new Error(`Unknown target "${key}". Use: testnode or sepolia`);
  return cfg;
}

export const settings = {
  pollIntervalMs: Number(process.env.POLL_INTERVAL_MS ?? 2000),
  dashboardPort: Number(process.env.DASHBOARD_PORT ?? 3030),
};
