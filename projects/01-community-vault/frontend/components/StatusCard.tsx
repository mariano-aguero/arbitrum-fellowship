"use client";

import { formatEther } from "viem";
import { vaultAddress } from "@/lib/contract";
import { short } from "@/lib/format";
import type { VaultView } from "@/hooks/useVault";
import { Countdown } from "./Countdown";

const STATUS_STYLES: Record<string, string> = {
  Active: "bg-emerald-500/15 text-emerald-400 ring-emerald-500/30",
  Successful: "bg-sky-500/15 text-sky-400 ring-sky-500/30",
  Failed: "bg-rose-500/15 text-rose-400 ring-rose-500/30",
};

// Read-only slice: StatusCard never touches the write API.
type StatusCardProps = Pick<
  VaultView,
  | "goal"
  | "deadline"
  | "totalRaised"
  | "statusLabel"
  | "paused"
  | "cvtBalance"
  | "progress"
  | "address"
  | "readError"
>;

export function StatusCard({ vault }: { vault: StatusCardProps }) {
  const { goal, deadline, totalRaised, statusLabel, paused, cvtBalance, progress } =
    vault;

  return (
    <section className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6">
      {vault.readError ? (
        <p className="text-sm text-rose-400">
          Could not reach the vault at {short(vaultAddress)}. Check that your
          local node is running and the contract is deployed, or set{" "}
          <code>NEXT_PUBLIC_VAULT_ADDRESS</code> to the deployed proxy address.
        </p>
      ) : (
        <>
          <div className="mb-4 flex items-center justify-between">
            <span
              className={`rounded-full px-3 py-1 text-xs font-medium ring-1 ${
                statusLabel ? STATUS_STYLES[statusLabel] : "bg-zinc-800"
              }`}
            >
              {statusLabel ?? "Loading…"}
              {paused && " · paused"}
            </span>
            <span className="text-sm text-zinc-400">
              {deadline !== undefined && <Countdown deadline={deadline} />}
            </span>
          </div>

          <div className="mb-2 flex items-end justify-between">
            <p className="text-3xl font-semibold tabular-nums">
              {totalRaised !== undefined ? (
                formatEther(totalRaised)
              ) : (
                <span className="inline-block h-7 w-24 animate-pulse rounded bg-zinc-800 align-middle" />
              )}{" "}
              <span className="text-base font-normal text-zinc-400">
                / {goal !== undefined ? formatEther(goal) : "—"} ETH
              </span>
            </p>
            <p className="text-sm text-zinc-400">{progress}%</p>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
            <div
              className="h-full rounded-full bg-indigo-500 transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>

          {vault.address && (
            <p className="mt-4 text-sm text-zinc-400">
              Your receipt balance:{" "}
              <span className="text-zinc-200">
                {cvtBalance !== undefined ? formatEther(cvtBalance) : "…"} CVT
              </span>
            </p>
          )}
        </>
      )}
    </section>
  );
}
