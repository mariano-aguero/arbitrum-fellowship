// Toy contract I wrote just to burn gas: burn(n) hashes in a loop n times,
// so the workload can spam it and give the monitor something to measure.
// Compiled once with Foundry (solc 0.8.33) and pasted the bytecode here so
// this project doesn't need a Solidity toolchain installed.
//   contract GasBurner {
//     uint256 public x;
//     function burn(uint256 iterations) external {
//       uint256 acc = x;
//       for (uint256 i = 0; i < iterations; i++) acc = uint256(keccak256(abi.encode(acc, i)));
//       x = acc;
//     }
//   }

// Creation bytecode taken from `forge inspect GasBurner bytecode` after
// compiling the contract above; deployed as-is via viem's deployContract.
export const gasBurnerBytecode =
  "0x6080604052348015600e575f5ffd5b506101b58061001c5f395ff3fe608060405234801561000f575f5ffd5b5060043610610034575f3560e01c80630c55699c1461003857806342966c6814610056575b5f5ffd5b610040610072565b60405161004d91906100e6565b60405180910390f35b610070600480360381019061006b919061012d565b610077565b005b5f5481565b5f5f5490505f5f90505b828110156100c357818160405160200161009c929190610158565b604051602081830303815290604052805190602001205f1c91508080600101915050610081565b50805f819055505050565b5f819050919050565b6100e0816100ce565b82525050565b5f6020820190506100f95f8301846100d7565b92915050565b5f5ffd5b61010c816100ce565b8114610116575f5ffd5b50565b5f8135905061012781610103565b92915050565b5f60208284031215610142576101416100ff565b5b5f61014f84828501610119565b91505092915050565b5f60408201905061016b5f8301856100d7565b61017860208301846100d7565b939250505056fea264697066735822122041d08afde8a625a03d3d933038ad258dc418b0f9b5f3f5b02d53b97ef594751164736f6c63430008210033" as const;

export const gasBurnerAbi = [
  {
    type: "function",
    name: "burn",
    stateMutability: "nonpayable",
    inputs: [{ name: "iterations", type: "uint256" }],
    outputs: [],
  },
  {
    type: "function",
    name: "x",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
] as const;
