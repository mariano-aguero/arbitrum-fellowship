import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-toolbox";
import "@openzeppelin/hardhat-upgrades";
import "dotenv/config";

const PRIVATE_KEY = process.env.PRIVATE_KEY;

const config: HardhatUserConfig = {
  solidity: "0.8.27",
  networks: {
    arbitrumSepolia: {
      url: "https://sepolia-rollup.arbitrum.io/rpc",
      accounts: PRIVATE_KEY ? [PRIVATE_KEY] : [],
    },
  },
  // Etherscan V2 uses one multichain key and a single unified endpoint
  // (api.etherscan.io/v2 + chainid); hardhat-verify already knows Arbitrum
  // Sepolia (421614), so no customChains override is needed.
  etherscan: {
    apiKey: process.env.ARBISCAN_API_KEY ?? "",
  },
};

export default config;
