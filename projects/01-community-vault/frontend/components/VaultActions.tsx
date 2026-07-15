"use client";

import { useMemo, useState } from "react";
import { BaseError, formatEther, parseEther } from "viem";
import type { VaultView } from "@/hooks/useVault";
import { TxButton } from "./TxButton";

export function VaultActions({ vault }: { vault: VaultView }) {
  const [amount, setAmount] = useState("");
  const {
    statusLabel,
    paused,
    withdrawn,
    cvtBalance,
    walletBalance,
    isOwner,
    busy,
    lastAction,
    writeError,
    isConfirmed,
  } = vault;

  // Parse defensively: free-text input can be invalid ("1,5", "abc"). null =
  // not a usable positive amount, which also disables the button.
  const parsedAmount = useMemo(() => {
    if (!amount) return null;
    try {
      const value = parseEther(amount);
      return value > 0n ? value : null;
    } catch {
      return null;
    }
  }, [amount]);

  const amountInvalid = amount.length > 0 && parsedAmount === null;

  // "Max" leaves a little ETH behind for gas so the contribution can't consume
  // the whole balance and then fail to pay for itself.
  const GAS_RESERVE = parseEther("0.0005");
  const maxContributable =
    walletBalance !== undefined && walletBalance > GAS_RESERVE
      ? walletBalance - GAS_RESERVE
      : 0n;

  const errorMessage = writeError
    ? writeError instanceof BaseError
      ? writeError.shortMessage
      : writeError.message
    : null;

  return (
    <section className="flex flex-col gap-4">
      {statusLabel === "Active" && !paused && (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>
              Available:{" "}
              <span className="text-zinc-200">
                {walletBalance !== undefined
                  ? Number(formatEther(walletBalance)).toFixed(4)
                  : "…"}{" "}
                ETH
              </span>
            </span>
            <button
              type="button"
              onClick={() => setAmount(formatEther(maxContributable))}
              disabled={busy || maxContributable === 0n}
              className="rounded px-1.5 py-0.5 font-medium text-indigo-400 hover:text-indigo-300 disabled:opacity-40"
            >
              Max
            </button>
          </div>
          <div className="flex gap-2">
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Amount in ETH"
              inputMode="decimal"
              disabled={busy}
              className="flex-1 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm outline-none focus:border-indigo-500 disabled:opacity-50"
            />
            <TxButton
              onClick={() => parsedAmount && vault.contribute(parsedAmount)}
              busy={busy}
              active={lastAction === "contribute"}
              disabled={!parsedAmount}
              idle="Contribute"
              className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium hover:bg-indigo-500 disabled:opacity-50"
            />
          </div>
          {amountInvalid && (
            <p className="text-xs text-rose-400">Enter a valid ETH amount.</p>
          )}
          {parsedAmount !== null &&
            walletBalance !== undefined &&
            parsedAmount > walletBalance && (
              <p className="text-xs text-rose-400">
                Amount exceeds your balance.
              </p>
            )}
        </div>
      )}

      {statusLabel === "Failed" && (cvtBalance ?? 0n) > 0n && (
        <TxButton
          onClick={vault.refund}
          busy={busy}
          active={lastAction === "refund"}
          idle={`Refund ${cvtBalance !== undefined ? formatEther(cvtBalance) : ""} ETH`}
          className="rounded-lg bg-rose-600 px-5 py-2 text-sm font-medium hover:bg-rose-500 disabled:opacity-50"
        />
      )}

      {isOwner && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4">
          <p className="mb-3 text-xs font-medium uppercase tracking-wide text-zinc-500">
            Owner panel
          </p>
          <div className="flex flex-wrap gap-2">
            <TxButton
              onClick={vault.withdraw}
              busy={busy}
              active={lastAction === "withdraw"}
              disabled={statusLabel !== "Successful" || withdrawn}
              idle={withdrawn ? "Funds withdrawn" : "Withdraw funds"}
              className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium hover:bg-sky-500 disabled:opacity-40"
            />
            <TxButton
              onClick={vault.togglePause}
              busy={busy}
              active={lastAction === "pause" || lastAction === "unpause"}
              idle={paused ? "Unpause contributions" : "Pause contributions"}
              className="rounded-lg bg-zinc-700 px-4 py-2 text-sm font-medium hover:bg-zinc-600 disabled:opacity-50"
            />
          </div>
          <p className="mt-2 text-xs text-zinc-500">
            Withdraw unlocks once the goal is met. Pausing never blocks refunds.
          </p>
        </div>
      )}

      {errorMessage && (
        <p className="break-words text-sm text-rose-400">{errorMessage}</p>
      )}
      {isConfirmed && (
        <p className="text-sm text-emerald-400">
          Transaction confirmed ({lastAction}).
        </p>
      )}
    </section>
  );
}
