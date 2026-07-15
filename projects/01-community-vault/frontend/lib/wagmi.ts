import { createConfig, http } from "wagmi";
import { arbitrumSepolia, foundry } from "wagmi/chains";
import { injected } from "wagmi/connectors";

// RPC endpoints are env-driven (with local-friendly defaults) so the same build
// can point at a private/paid node without editing source. `foundry` (chain id
// 31337) matches both Anvil and the Hardhat node.
const localRpc =
  process.env.NEXT_PUBLIC_LOCAL_RPC_URL ?? "http://127.0.0.1:8545";
const arbitrumSepoliaRpc =
  process.env.NEXT_PUBLIC_ARBITRUM_SEPOLIA_RPC_URL ??
  "https://sepolia-rollup.arbitrum.io/rpc";

export const config = createConfig({
  chains: [foundry, arbitrumSepolia],
  connectors: [injected()],
  // Defer hydration of the persisted connection until after the first client
  // render, so SSR and client markup match (no hydration mismatch).
  ssr: true,
  transports: {
    [foundry.id]: http(localRpc),
    [arbitrumSepolia.id]: http(arbitrumSepoliaRpc),
  },
});

// The chain the vault is deployed on. Reads are pinned to it so the campaign
// loads even before a wallet connects (and regardless of the wallet's network).
// Defaults to the local node; set NEXT_PUBLIC_CHAIN_ID=421614 for Arbitrum Sepolia.
export const targetChainId =
  process.env.NEXT_PUBLIC_CHAIN_ID === String(arbitrumSepolia.id)
    ? arbitrumSepolia.id
    : foundry.id;

declare module "wagmi" {
  interface Register {
    config: typeof config;
  }
}
