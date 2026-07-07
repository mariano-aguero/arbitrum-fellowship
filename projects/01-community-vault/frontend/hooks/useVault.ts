"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { zeroAddress } from "viem";
import {
  useBalance,
  useConnection,
  useReadContracts,
  useSwitchChain,
  useWaitForTransactionReceipt,
  useWriteContract,
} from "wagmi";
import { arbitrumSepolia } from "wagmi/chains";
import { STATUS_LABELS, vaultAbi, vaultAddress } from "@/lib/contract";
import { targetChainId } from "@/lib/wagmi";

// Vault reads + writes. Static reads (config that never changes) are split from
// live reads (polled) so we don't refetch immutable data every 5s.
export function useVault() {
  const { address, chainId } = useConnection();
  const { mutate: switchChain } = useSwitchChain();
  const queryClient = useQueryClient();
  const vault = { abi: vaultAbi, address: vaultAddress } as const;

  const { data: nativeBalance } = useBalance({
    address,
    chainId: targetChainId,
    query: { enabled: !!address },
  });

  const { data: staticData, error: staticError } = useReadContracts({
    contracts: [
      { ...vault, chainId: targetChainId, functionName: "goal" },
      { ...vault, chainId: targetChainId, functionName: "deadline" },
      { ...vault, chainId: targetChainId, functionName: "owner" },
    ],
    // poll until it loads (survives a cold node), then stop
    query: {
      refetchInterval: (query) => (query.state.data ? false : 5_000),
    },
  });

  const {
    data: liveData,
    error: liveError,
    queryKey: liveQueryKey,
  } = useReadContracts({
    contracts: [
      { ...vault, chainId: targetChainId, functionName: "totalRaised" },
      { ...vault, chainId: targetChainId, functionName: "getStatus" },
      { ...vault, chainId: targetChainId, functionName: "paused" },
      { ...vault, chainId: targetChainId, functionName: "withdrawn" },
      {
        ...vault,
        chainId: targetChainId,
        functionName: "balanceOf",
        args: [address ?? zeroAddress],
      },
    ],
    query: { refetchInterval: 5_000 },
  });

  const {
    mutate: writeContract,
    data: txHash,
    variables,
    isPending: isSigning,
    error: writeError,
    reset,
  } = useWriteContract();

  const { isLoading: isConfirming, isSuccess: isConfirmed } =
    useWaitForTransactionReceipt({ hash: txHash });

  // key the refresh on txHash, not liveQueryKey (wagmi rebuilds that ref every
  // render, which would loop the invalidation while isConfirmed stays true)
  const liveQueryKeyRef = useRef(liveQueryKey);
  liveQueryKeyRef.current = liveQueryKey;
  useEffect(() => {
    if (isConfirmed) {
      queryClient.invalidateQueries({ queryKey: liveQueryKeyRef.current });
    }
  }, [isConfirmed, txHash, queryClient]);

  const goal = staticData?.[0]?.result;
  const deadline = staticData?.[1]?.result;
  const owner = staticData?.[2]?.result;
  const totalRaised = liveData?.[0]?.result;
  const status = liveData?.[1]?.result;
  const paused = liveData?.[2]?.result;
  const withdrawn = liveData?.[3]?.result;
  const cvtBalance = liveData?.[4]?.result;

  const statusLabel = status !== undefined ? STATUS_LABELS[status] : undefined;
  const isOwner =
    !!address && !!owner && address.toLowerCase() === owner.toLowerCase();
  // only matters for writing; reads already hit targetChainId directly
  const isWrongNetwork = chainId !== undefined && chainId !== targetChainId;

  const explorerBase =
    targetChainId === arbitrumSepolia.id
      ? arbitrumSepolia.blockExplorers.default.url
      : undefined;
  const explorerAddressUrl = explorerBase
    ? `${explorerBase}/address/${vaultAddress}`
    : undefined;
  const progress =
    goal !== undefined && goal > 0n && totalRaised !== undefined
      ? Math.min(Number((totalRaised * 100n) / goal), 100)
      : 0;

  const contribute = (value: bigint) => {
    reset();
    writeContract({ ...vault, functionName: "contribute", value });
  };

  const act = (functionName: "withdraw" | "refund" | "pause" | "unpause") => {
    reset();
    writeContract({ ...vault, functionName });
  };

  return {
    address,
    chainId,
    isWrongNetwork,
    explorerAddressUrl,
    switchToVaultChain: () => switchChain({ chainId: targetChainId }),
    goal,
    deadline,
    owner,
    totalRaised,
    paused,
    withdrawn,
    cvtBalance,
    walletBalance: nativeBalance?.value,
    statusLabel,
    isOwner,
    progress,
    readError: Boolean(staticError ?? liveError),
    contribute,
    withdraw: () => act("withdraw"),
    refund: () => act("refund"),
    togglePause: () => act(paused ? "unpause" : "pause"),
    busy: isSigning || isConfirming,
    lastAction: variables?.functionName,
    writeError,
    isConfirmed,
  };
}

export type VaultView = ReturnType<typeof useVault>;
