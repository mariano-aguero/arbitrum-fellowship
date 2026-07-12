import { createPublicClient, http } from "viem";

// No chain object: we only do reads, so a bare transport is enough.
export function makeClient(rpcUrl: string) {
  return createPublicClient({ transport: http(rpcUrl) });
}

export type Client = ReturnType<typeof makeClient>;
