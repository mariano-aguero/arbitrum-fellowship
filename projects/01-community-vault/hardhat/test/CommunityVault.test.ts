import {
  loadFixture,
  time,
} from "@nomicfoundation/hardhat-toolbox/network-helpers";
import { expect } from "chai";
import { ethers, upgrades } from "hardhat";
import type { CommunityVault, CommunityVaultV2Mock } from "../typechain-types";

const GOAL = ethers.parseEther("10");
const DURATION = 7 * 24 * 60 * 60; // 7 days

describe("CommunityVault", () => {
  // Shared "given": an initialized vault proxy, 10 ETH goal, 7-day deadline.
  async function deployVaultFixture() {
    const [owner, alice, bob] = await ethers.getSigners();
    const deadline = (await time.latest()) + DURATION;

    const CommunityVault = await ethers.getContractFactory("CommunityVault", owner);
    const vault = (await upgrades.deployProxy(
      CommunityVault,
      [GOAL, deadline, owner.address],
      { kind: "uups" }
    )) as unknown as CommunityVault;
    await vault.waitForDeployment();

    return { vault, owner, alice, bob, deadline };
  }

  describe("initialize", () => {
    it("given a deployed proxy, when reading config, then it matches the initialize args", async () => {
      const { vault, owner, deadline } = await loadFixture(deployVaultFixture);

      expect(await vault.goal()).to.equal(GOAL);
      expect(await vault.deadline()).to.equal(deadline);
      expect(await vault.owner()).to.equal(owner.address);
      expect(await vault.name()).to.equal("Community Vault Token");
      expect(await vault.symbol()).to.equal("CVT");
    });

    it("given an initialized proxy, when initializing again, then it reverts", async () => {
      const { vault, alice, deadline } = await loadFixture(deployVaultFixture);

      await expect(
        vault.initialize(GOAL, deadline, alice.address)
      ).to.be.revertedWithCustomError(vault, "InvalidInitialization");
    });

    it("given a past deadline, when deploying, then it reverts", async () => {
      const [owner] = await ethers.getSigners();
      const CommunityVault = await ethers.getContractFactory("CommunityVault", owner);
      const past = await time.latest();

      await expect(
        upgrades.deployProxy(CommunityVault, [GOAL, past, owner.address], {
          kind: "uups",
        })
      ).to.be.revertedWithCustomError(CommunityVault, "InvalidDeadline");
    });

    it("given a zero goal, when deploying, then it reverts", async () => {
      const [owner] = await ethers.getSigners();
      const CommunityVault = await ethers.getContractFactory("CommunityVault", owner);
      const deadline = (await time.latest()) + DURATION;

      await expect(
        upgrades.deployProxy(CommunityVault, [0, deadline, owner.address], {
          kind: "uups",
        })
      ).to.be.revertedWithCustomError(CommunityVault, "InvalidGoal");
    });
  });

  describe("contribute", () => {
    it("given an active campaign, when contributing, then it mints CVT 1:1 and emits", async () => {
      const { vault, alice } = await loadFixture(deployVaultFixture);
      const amount = ethers.parseEther("1");

      await expect(vault.connect(alice).contribute({ value: amount }))
        .to.emit(vault, "ContributionReceived")
        .withArgs(alice.address, amount);

      expect(await vault.balanceOf(alice.address)).to.equal(amount);
      expect(await vault.contributions(alice.address)).to.equal(amount);
      expect(await vault.totalRaised()).to.equal(amount);
      expect(await ethers.provider.getBalance(vault.target)).to.equal(amount);
    });

    it("given the goal already met, when contributing, then it reverts (campaign closed)", async () => {
      const { vault, alice, bob } = await loadFixture(deployVaultFixture);

      await vault.connect(alice).contribute({ value: GOAL });

      await expect(
        vault.connect(bob).contribute({ value: ethers.parseEther("1") })
      ).to.be.revertedWithCustomError(vault, "GoalReached");
    });

    it("given the deadline passed, when contributing, then it reverts", async () => {
      const { vault, alice, deadline } = await loadFixture(deployVaultFixture);
      await time.increaseTo(deadline);

      await expect(
        vault.connect(alice).contribute({ value: 1n })
      ).to.be.revertedWithCustomError(vault, "DeadlinePassed");
    });

    it("given zero value, when contributing, then it reverts", async () => {
      const { vault, alice } = await loadFixture(deployVaultFixture);

      await expect(
        vault.connect(alice).contribute({ value: 0 })
      ).to.be.revertedWithCustomError(vault, "ZeroContribution");
    });
  });

  describe("withdraw", () => {
    it("given the goal met, when the owner withdraws, then they get the full balance and it emits", async () => {
      const { vault, owner, alice } = await loadFixture(deployVaultFixture);
      await vault.connect(alice).contribute({ value: GOAL });

      await expect(vault.connect(owner).withdraw())
        .to.emit(vault, "FundsWithdrawn")
        .withArgs(owner.address, GOAL);

      expect(await ethers.provider.getBalance(vault.target)).to.equal(0n);
    });

    it("given the goal met before the deadline, when the owner withdraws, then it succeeds", async () => {
      const { vault, owner, alice } = await loadFixture(deployVaultFixture);
      await vault.connect(alice).contribute({ value: GOAL });

      await expect(vault.connect(owner).withdraw()).to.changeEtherBalance(
        owner,
        GOAL
      );
    });

    it("given an already withdrawn vault, when withdrawing again, then it reverts", async () => {
      const { vault, owner, alice } = await loadFixture(deployVaultFixture);
      await vault.connect(alice).contribute({ value: GOAL });
      await vault.connect(owner).withdraw();

      await expect(vault.connect(owner).withdraw()).to.be.revertedWithCustomError(
        vault,
        "AlreadyWithdrawn"
      );
    });

    it("given the goal not met, when the owner withdraws, then it reverts", async () => {
      const { vault, owner, alice } = await loadFixture(deployVaultFixture);
      await vault.connect(alice).contribute({ value: ethers.parseEther("1") });

      await expect(vault.connect(owner).withdraw()).to.be.revertedWithCustomError(
        vault,
        "GoalNotReached"
      );
    });

    it("given a non-owner, when withdrawing, then it reverts", async () => {
      const { vault, alice } = await loadFixture(deployVaultFixture);
      await vault.connect(alice).contribute({ value: GOAL });

      await expect(vault.connect(alice).withdraw())
        .to.be.revertedWithCustomError(vault, "OwnableUnauthorizedAccount")
        .withArgs(alice.address);
    });
  });

  describe("refund (token-as-claim)", () => {
    it("given a failed campaign, when a holder refunds, then it burns their CVT and returns the ETH", async () => {
      const { vault, alice, deadline } = await loadFixture(deployVaultFixture);
      const amount = ethers.parseEther("1");
      await vault.connect(alice).contribute({ value: amount });
      await time.increaseTo(deadline);

      await expect(vault.connect(alice).refund())
        .to.emit(vault, "RefundClaimed")
        .withArgs(alice.address, amount);

      expect(await vault.balanceOf(alice.address)).to.equal(0n);
      expect(await vault.totalSupply()).to.equal(0n);
      expect(await ethers.provider.getBalance(vault.target)).to.equal(0n);
    });

    it("given an already refunded holder, when refunding again, then it reverts", async () => {
      const { vault, alice, deadline } = await loadFixture(deployVaultFixture);
      await vault.connect(alice).contribute({ value: ethers.parseEther("1") });
      await time.increaseTo(deadline);
      await vault.connect(alice).refund();

      await expect(vault.connect(alice).refund()).to.be.revertedWithCustomError(
        vault,
        "NothingToRefund"
      );
    });

    it("given an address with no CVT, when refunding, then it reverts", async () => {
      const { vault, alice, bob, deadline } = await loadFixture(deployVaultFixture);
      await vault.connect(alice).contribute({ value: ethers.parseEther("1") });
      await time.increaseTo(deadline);

      await expect(vault.connect(bob).refund()).to.be.revertedWithCustomError(
        vault,
        "NothingToRefund"
      );
    });

    it("given the deadline not reached, when refunding, then it reverts", async () => {
      const { vault, alice } = await loadFixture(deployVaultFixture);
      await vault.connect(alice).contribute({ value: ethers.parseEther("1") });

      await expect(vault.connect(alice).refund()).to.be.revertedWithCustomError(
        vault,
        "DeadlineNotReached"
      );
    });

    it("given the goal met, when refunding, then it reverts", async () => {
      const { vault, alice, deadline } = await loadFixture(deployVaultFixture);
      await vault.connect(alice).contribute({ value: GOAL });
      await time.increaseTo(deadline);

      await expect(vault.connect(alice).refund()).to.be.revertedWithCustomError(
        vault,
        "GoalReached"
      );
    });

    it("given tokens transferred away, when refunding, then only the holder can", async () => {
      const { vault, alice, bob, deadline } = await loadFixture(deployVaultFixture);
      const amount = ethers.parseEther("1");
      await vault.connect(alice).contribute({ value: amount });
      await vault.connect(alice).transfer(bob.address, amount);
      await time.increaseTo(deadline);

      // alice sold her claim along with the tokens; bob cashes it in
      await expect(vault.connect(alice).refund()).to.be.revertedWithCustomError(
        vault,
        "NothingToRefund"
      );
      await expect(vault.connect(bob).refund()).to.changeEtherBalance(
        bob,
        amount
      );
      expect(await ethers.provider.getBalance(vault.target)).to.equal(0n);
    });
  });

  describe("getStatus", () => {
    const Status = { Active: 0n, Successful: 1n, Failed: 2n };

    it("given the goal not met, when the deadline passes, then Active becomes Failed", async () => {
      const { vault, deadline } = await loadFixture(deployVaultFixture);
      expect(await vault.getStatus()).to.equal(Status.Active);

      await time.increaseTo(deadline);
      expect(await vault.getStatus()).to.equal(Status.Failed);
    });

    it("given the goal met, when querying status, then it is Successful", async () => {
      const { vault, alice } = await loadFixture(deployVaultFixture);
      await vault.connect(alice).contribute({ value: GOAL });

      expect(await vault.getStatus()).to.equal(Status.Successful);
    });
  });

  describe("pausing", () => {
    it("given a paused vault, when contributing, then it reverts", async () => {
      const { vault, owner, alice } = await loadFixture(deployVaultFixture);
      await vault.connect(owner).pause();

      await expect(
        vault.connect(alice).contribute({ value: 1n })
      ).to.be.revertedWithCustomError(vault, "EnforcedPause");
    });

    it("given an unpaused vault, when contributing, then it succeeds", async () => {
      const { vault, owner, alice } = await loadFixture(deployVaultFixture);
      await vault.connect(owner).pause();
      await vault.connect(owner).unpause();

      await vault.connect(alice).contribute({ value: ethers.parseEther("1") });
      expect(await vault.totalRaised()).to.equal(ethers.parseEther("1"));
    });

    it("given a paused vault and a failed campaign, when refunding, then it still works", async () => {
      const { vault, owner, alice, deadline } = await loadFixture(deployVaultFixture);
      const amount = ethers.parseEther("1");
      await vault.connect(alice).contribute({ value: amount });
      await time.increaseTo(deadline);
      await vault.connect(owner).pause();

      // pause never blocks the exit
      await expect(vault.connect(alice).refund()).to.changeEtherBalance(
        alice,
        amount
      );
    });

    it("given a non-owner, when pausing, then it reverts", async () => {
      const { vault, alice } = await loadFixture(deployVaultFixture);

      await expect(vault.connect(alice).pause())
        .to.be.revertedWithCustomError(vault, "OwnableUnauthorizedAccount")
        .withArgs(alice.address);
    });
  });

  describe("UUPS upgrade", () => {
    it("given a V2 implementation, when the owner upgrades, then all proxy state survives", async () => {
      const { vault, owner, alice } = await loadFixture(deployVaultFixture);
      const amount = ethers.parseEther("3");
      await vault.connect(alice).contribute({ value: amount });

      const V2 = await ethers.getContractFactory("CommunityVaultV2Mock", owner);
      const upgraded = (await upgrades.upgradeProxy(
        vault.target,
        V2
      )) as unknown as CommunityVaultV2Mock;

      expect(await upgraded.version()).to.equal(2n);
      expect(await upgraded.totalRaised()).to.equal(amount);
      expect(await upgraded.balanceOf(alice.address)).to.equal(amount);
      expect(await upgraded.goal()).to.equal(GOAL);
      expect(await upgraded.owner()).to.equal(owner.address);
    });

    it("given a non-owner, when upgrading, then it reverts", async () => {
      const { vault, alice } = await loadFixture(deployVaultFixture);
      const V2 = await ethers.getContractFactory("CommunityVaultV2Mock", alice);

      await expect(
        upgrades.upgradeProxy(vault.target, V2)
      ).to.be.revertedWithCustomError(vault, "OwnableUnauthorizedAccount");
    });
  });
});
