// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import {Script, console} from "forge-std/Script.sol";
import {ERC1967Proxy} from "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";
import {CommunityVault} from "../src/CommunityVault.sol";

/// @notice Deploys the implementation plus its UUPS proxy, initialized in the
///         same tx. Env overrides: GOAL_ETH in whole ether (default 10),
///         DURATION_DAYS (default 7). The broadcaster becomes the owner.
contract DeployCommunityVault is Script {
    function run() external {
        uint256 goal = vm.envOr("GOAL_ETH", uint256(10)) * 1 ether;
        uint256 durationDays = vm.envOr("DURATION_DAYS", uint256(7));
        uint256 deadline = block.timestamp + durationDays * 1 days;

        vm.startBroadcast();

        CommunityVault implementation = new CommunityVault();
        ERC1967Proxy proxy = new ERC1967Proxy(
            address(implementation),
            abi.encodeCall(CommunityVault.initialize, (goal, deadline, msg.sender))
        );

        vm.stopBroadcast();

        console.log("CommunityVault implementation:", address(implementation));
        console.log("CommunityVault proxy:         ", address(proxy));
        console.log("goal (wei):                   ", goal);
        console.log("deadline (unix):              ", deadline);
    }
}
