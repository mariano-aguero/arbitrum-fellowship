import { createWalletClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { flag, numFlag } from "./args.js";
import { makeClient } from "./clients.js";
import { resolveTarget } from "./config.js";
import { gasBurnerAbi, gasBurnerBytecode } from "./gasBurner.js";

// nitro-testnode pre-funded dev account. Public test key, never a real one.
const DEFAULT_TESTNODE_KEY =
  "0xb6b15c8cb491557369f3c7d2c287b053eb229daa9c22138887752191c9520659";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const target = resolveTarget(flag("--target"));
  const rawKey = process.env.WORKLOAD_PRIVATE_KEY || DEFAULT_TESTNODE_KEY;
  const account = privateKeyToAccount(rawKey as `0x${string}`);

  const bursts = numFlag("--bursts", 24);
  const perBurst = numFlag("--per-burst", 25);
  const baseIterations = numFlag("--iterations", 400);
  const amplitude = numFlag("--amplitude", 300); // sine swing around the base
  const period = numFlag("--period", 8); // bursts per full sine cycle
  const pauseMs = numFlag("--pause", 1500);

  const l2 = makeClient(target.l2RpcUrl);
  const wallet = createWalletClient({ account, transport: http(target.l2RpcUrl) });

  console.log(`Workload on ${target.label}, signer ${account.address}`);

  const deployHash = await wallet.deployContract({
    abi: gasBurnerAbi,
    bytecode: gasBurnerBytecode,
    chain: null,
  });
  const receipt = await l2.waitForTransactionReceipt({ hash: deployHash });
  const contract = receipt.contractAddress;
  if (!contract) throw new Error("deploy failed: no contract address");
  console.log(`Deployed GasBurner at ${contract}`);

  // manual nonces so a whole burst can go out in parallel
  let nonce = await l2.getTransactionCount({ address: account.address });
  console.log(
    `Sending ${bursts} bursts × ${perBurst} txs (burn ~${baseIterations}±${amplitude} iters, sine period ${period}), ${pauseMs}ms apart...`,
  );

  for (let b = 0; b < bursts; b++) {
    // gas per burst follows a sine wave instead of a flat line;
    // small random jitter so the curve doesn't look too synthetic
    const wave = amplitude * Math.sin((2 * Math.PI * b) / period);
    const jitter = (Math.random() - 0.5) * amplitude * 0.2;
    const iterations = BigInt(Math.max(1, Math.round(baseIterations + wave + jitter)));

    const sends = Array.from({ length: perBurst }, () =>
      wallet.writeContract({
        address: contract,
        abi: gasBurnerAbi,
        functionName: "burn",
        args: [iterations],
        nonce: nonce++,
        chain: null,
      }),
    );
    const results = await Promise.allSettled(sends);
    const ok = results.filter((r) => r.status === "fulfilled").length;
    console.log(`  burst ${b + 1}/${bursts}: ${ok}/${perBurst} sent (${iterations} iters)`);
    if (b < bursts - 1) await sleep(pauseMs);
  }

  console.log("Workload done.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
