import { ethers, upgrades, network } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();

  const goal = ethers.parseEther(process.env.GOAL_ETH || "10");
  const durationDays = Number(process.env.DURATION_DAYS || "7");
  const latestBlock = await ethers.provider.getBlock("latest");
  const deadline = latestBlock!.timestamp + durationDays * 24 * 60 * 60;

  console.log(`Deploying CommunityVault (UUPS proxy) to ${network.name}`);
  console.log(`  deployer: ${deployer.address}`);
  console.log(`  goal:     ${ethers.formatEther(goal)} ETH`);
  console.log(`  deadline: ${new Date(deadline * 1000).toISOString()}`);

  const CommunityVault = await ethers.getContractFactory("CommunityVault");
  const vault = await upgrades.deployProxy(
    CommunityVault,
    [goal, deadline, deployer.address],
    { kind: "uups" }
  );
  await vault.waitForDeployment();

  const proxyAddress = await vault.getAddress();
  const implementationAddress =
    await upgrades.erc1967.getImplementationAddress(proxyAddress);

  console.log(`\nCommunityVault proxy:          ${proxyAddress}`);
  console.log(`CommunityVault implementation: ${implementationAddress}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
