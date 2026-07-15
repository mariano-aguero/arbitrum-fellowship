"use client";

import { useConnect, useConnection, useConnectors, useDisconnect } from "wagmi";
import { short } from "@/lib/format";

export function ConnectButton() {
  const { address, isConnected } = useConnection();
  const { mutate: connect, isPending: isConnecting } = useConnect();
  const connectors = useConnectors();
  const { mutate: disconnect } = useDisconnect();

  if (isConnected) {
    return (
      <button
        onClick={() => disconnect()}
        className="rounded-lg bg-zinc-800 px-4 py-2 text-sm hover:bg-zinc-700"
      >
        {short(address)} · disconnect
      </button>
    );
  }

  return (
    <button
      onClick={() => connect({ connector: connectors[0] })}
      disabled={isConnecting}
      className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium hover:bg-indigo-500 disabled:opacity-50"
    >
      Connect wallet
    </button>
  );
}
