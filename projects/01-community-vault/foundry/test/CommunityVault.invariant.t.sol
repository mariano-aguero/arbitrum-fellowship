// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import {Test} from "forge-std/Test.sol";
import {ERC1967Proxy} from "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";
import {CommunityVault} from "../src/CommunityVault.sol";

// Feeds the vault random contribute / transfer / warp / refund sequences
// across 5 actors. withdraw() stays out on purpose: these invariants describe
// the vault while it still owes the contributors.
contract VaultHandler is Test {
    CommunityVault public immutable vault;
    address[] internal actors;

    constructor(CommunityVault _vault) {
        vault = _vault;
        for (uint256 i = 0; i < 5; i++) {
            address actor = address(uint160(0x1000 + i));
            actors.push(actor);
            vm.deal(actor, 1_000 ether);
        }
    }

    function _actor(uint256 seed) internal view returns (address) {
        return actors[seed % actors.length];
    }

    function contribute(uint256 actorSeed, uint256 amount) external {
        if (block.timestamp >= vault.deadline()) return;
        if (vault.totalRaised() >= vault.goal()) return; // campaign closed once goal met
        amount = bound(amount, 1, 50 ether);
        address actor = _actor(actorSeed);
        if (actor.balance < amount) return;

        vm.prank(actor);
        vault.contribute{value: amount}();
    }

    function transferTokens(uint256 fromSeed, uint256 toSeed, uint256 amount) external {
        address from = _actor(fromSeed);
        address to = _actor(toSeed);
        uint256 balance = vault.balanceOf(from);
        if (balance == 0 || from == to) return;
        amount = bound(amount, 1, balance);

        vm.prank(from);
        vault.transfer(to, amount);
    }

    function warp(uint256 delta) external {
        delta = bound(delta, 1 hours, 3 days);
        vm.warp(block.timestamp + delta);
    }

    function refund(uint256 actorSeed) external {
        if (block.timestamp < vault.deadline()) return;
        if (vault.totalRaised() >= vault.goal()) return;
        address actor = _actor(actorSeed);
        if (vault.balanceOf(actor) == 0) return;

        vm.prank(actor);
        vault.refund();
    }
}

contract CommunityVaultInvariantTest is Test {
    CommunityVault internal vault;
    VaultHandler internal handler;

    function setUp() public {
        CommunityVault implementation = new CommunityVault();
        // Goal high enough that the campaign can fail, so refunds get exercised.
        ERC1967Proxy proxy = new ERC1967Proxy(
            address(implementation),
            abi.encodeCall(CommunityVault.initialize, (10_000 ether, block.timestamp + 14 days, address(this)))
        );
        vault = CommunityVault(address(proxy));

        handler = new VaultHandler(vault);
        targetContract(address(handler));
    }

    // Every CVT out there is backed by exactly 1 wei in the vault: refunds can
    // never exceed the balance, and no ETH can get stuck without a claimer.
    function invariant_TokensBackedOneToOne() public view {
        assertEq(address(vault).balance, vault.totalSupply());
    }

    function invariant_TotalRaisedCoversSupply() public view {
        assertGe(vault.totalRaised(), vault.totalSupply());
    }
}
