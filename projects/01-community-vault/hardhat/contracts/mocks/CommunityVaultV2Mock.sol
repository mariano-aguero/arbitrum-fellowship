// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import {CommunityVault} from "../CommunityVault.sol";

/// @dev Test-only V2 to check that upgrades keep the proxy state. Adds no
///      state, so it doesn't need its own initializer.
/// @custom:oz-upgrades-unsafe-allow missing-initializer
contract CommunityVaultV2Mock is CommunityVault {
    function version() external pure returns (uint256) {
        return 2;
    }
}
