"use client";

import { vaultAddress } from "@/lib/contract";
import { short } from "@/lib/format";
import { useVault } from "@/hooks/useVault";
import { ConnectButton } from "@/components/ConnectButton";
import { StatusCard } from "@/components/StatusCard";
import { VaultActions } from "@/components/VaultActions";

export default function Home() {
  const vault = useVault();

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col gap-6 px-4 py-10">
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            Community Vault
          </h1>
          <p className="text-sm text-zinc-400">
            Crowdfunding vault at{" "}
            {vault.explorerAddressUrl ? (
              <a
                href={vault.explorerAddressUrl}
                target="_blank"
                rel="noopener noreferrer"
                title={vaultAddress}
                className="font-mono underline decoration-dotted underline-offset-2 hover:text-zinc-200"
              >
                {short(vaultAddress)}
              </a>
            ) : (
              <span title={vaultAddress} className="font-mono">
                {short(vaultAddress)}
              </span>
            )}
          </p>
        </div>
        <ConnectButton />
      </header>

      {vault.address && vault.isWrongNetwork && (
        <div className="flex items-center justify-between gap-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-300">
          <span>Wrong network. Switch to the vault&apos;s chain to transact.</span>
          <button
            onClick={vault.switchToVaultChain}
            className="shrink-0 rounded-lg bg-amber-500/20 px-3 py-1.5 font-medium hover:bg-amber-500/30"
          >
            Switch network
          </button>
        </div>
      )}

      <StatusCard vault={vault} />

      {vault.address && !vault.readError && !vault.isWrongNetwork && (
        <VaultActions vault={vault} />
      )}

      <footer className="mt-auto pt-8 text-center text-xs text-zinc-600">
        Receipt tokens are the claim: refunds burn your CVT and return ETH 1:1.
      </footer>
    </main>
  );
}
