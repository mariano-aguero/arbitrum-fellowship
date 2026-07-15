// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import {Test} from "forge-std/Test.sol";
import {ERC1967Proxy} from "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";
import {Initializable} from "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import {OwnableUpgradeable} from "@openzeppelin/contracts-upgradeable/access/OwnableUpgradeable.sol";
import {PausableUpgradeable} from "@openzeppelin/contracts-upgradeable/utils/PausableUpgradeable.sol";
import {CommunityVault} from "../src/CommunityVault.sol";

contract CommunityVaultV2 is CommunityVault {
    function version() external pure returns (uint256) {
        return 2;
    }
}

// Tries to re-enter refund() from its receive() hook.
contract ReentrantAttacker {
    CommunityVault private immutable vault;

    constructor(CommunityVault _vault) {
        vault = _vault;
    }

    function contribute() external payable {
        vault.contribute{value: msg.value}();
    }

    function attack() external {
        vault.refund();
    }

    receive() external payable {
        vault.refund();
    }
}

contract CommunityVaultTest is Test {
    CommunityVault internal vault;
    CommunityVault internal implementation;

    address internal owner = makeAddr("owner");
    address internal alice = makeAddr("alice");
    address internal bob = makeAddr("bob");

    uint256 internal constant GOAL = 10 ether;
    uint256 internal deadline;

    event ContributionReceived(address indexed contributor, uint256 amount);
    event FundsWithdrawn(address indexed owner, uint256 amount);
    event RefundClaimed(address indexed contributor, uint256 amount);

    function setUp() public {
        deadline = block.timestamp + 7 days;

        implementation = new CommunityVault();
        ERC1967Proxy proxy = new ERC1967Proxy(
            address(implementation),
            abi.encodeCall(CommunityVault.initialize, (GOAL, deadline, owner))
        );
        vault = CommunityVault(address(proxy));

        vm.deal(alice, 100 ether);
        vm.deal(bob, 100 ether);
    }

    // Campaign that failed: one contribution, deadline hit, goal not met.
    function _givenFailedCampaign(address contributor, uint256 amount) internal {
        vm.prank(contributor);
        vault.contribute{value: amount}();
        vm.warp(deadline);
    }

    /* ------------------------------ initialize ------------------------------ */

    function test_GivenDeployedProxy_WhenReadingConfig_ThenMatchesInitializeArgs() public view {
        assertEq(vault.goal(), GOAL);
        assertEq(vault.deadline(), deadline);
        assertEq(vault.owner(), owner);
        assertEq(vault.name(), "Community Vault Token");
        assertEq(vault.symbol(), "CVT");
    }

    function test_GivenInitializedProxy_WhenInitializingAgain_ThenReverts() public {
        vm.expectRevert(Initializable.InvalidInitialization.selector);
        vault.initialize(GOAL, deadline, alice);
    }

    function test_GivenBareImplementation_WhenInitializing_ThenReverts() public {
        vm.expectRevert(Initializable.InvalidInitialization.selector);
        implementation.initialize(GOAL, deadline, alice);
    }

    function test_GivenPastDeadline_WhenDeployingProxy_ThenReverts() public {
        CommunityVault impl = new CommunityVault();

        vm.expectRevert(CommunityVault.InvalidDeadline.selector);
        new ERC1967Proxy(
            address(impl),
            abi.encodeCall(CommunityVault.initialize, (GOAL, block.timestamp, owner))
        );
    }

    function test_GivenZeroGoal_WhenDeployingProxy_ThenReverts() public {
        CommunityVault impl = new CommunityVault();

        vm.expectRevert(CommunityVault.InvalidGoal.selector);
        new ERC1967Proxy(
            address(impl),
            abi.encodeCall(CommunityVault.initialize, (0, deadline, owner))
        );
    }

    /* ------------------------------ contribute ------------------------------ */

    function test_GivenActiveCampaign_WhenContributing_ThenMintsOneToOneAndEmits() public {
        vm.expectEmit(true, false, false, true, address(vault));
        emit ContributionReceived(alice, 1 ether);

        vm.prank(alice);
        vault.contribute{value: 1 ether}();

        assertEq(vault.balanceOf(alice), 1 ether);
        assertEq(vault.contributions(alice), 1 ether);
        assertEq(vault.totalRaised(), 1 ether);
        assertEq(address(vault).balance, 1 ether);
    }

    function test_GivenGoalAlreadyMet_WhenContributing_ThenReverts() public {
        vm.prank(alice);
        vault.contribute{value: GOAL}();

        // campaign closed once the goal is reached
        vm.prank(bob);
        vm.expectRevert(CommunityVault.GoalReached.selector);
        vault.contribute{value: 1 ether}();
    }

    function test_GivenDeadlinePassed_WhenContributing_ThenReverts() public {
        vm.warp(deadline);

        vm.prank(alice);
        vm.expectRevert(CommunityVault.DeadlinePassed.selector);
        vault.contribute{value: 1 ether}();
    }

    function test_GivenZeroValue_WhenContributing_ThenReverts() public {
        vm.prank(alice);
        vm.expectRevert(CommunityVault.ZeroContribution.selector);
        vault.contribute();
    }

    function testFuzz_GivenAnyAmount_WhenContributing_ThenMintsExactly(uint96 amount) public {
        amount = uint96(bound(amount, 1, 100 ether));

        vm.prank(alice);
        vault.contribute{value: amount}();

        assertEq(vault.balanceOf(alice), amount);
        assertEq(vault.totalSupply(), amount);
        assertEq(address(vault).balance, amount);
    }

    /* ------------------------------- withdraw ------------------------------- */

    function test_GivenGoalMet_WhenOwnerWithdraws_ThenReceivesFullBalanceAndEmits() public {
        vm.prank(alice);
        vault.contribute{value: GOAL}();

        vm.expectEmit(true, false, false, true, address(vault));
        emit FundsWithdrawn(owner, GOAL);

        vm.prank(owner);
        vault.withdraw();

        assertEq(owner.balance, GOAL);
        assertEq(address(vault).balance, 0);
    }

    function test_GivenGoalMetBeforeDeadline_WhenOwnerWithdraws_ThenSucceeds() public {
        vm.prank(alice);
        vault.contribute{value: GOAL}();
        assertLt(block.timestamp, deadline);

        vm.prank(owner);
        vault.withdraw();

        assertEq(owner.balance, GOAL);
    }

    function test_GivenAlreadyWithdrawn_WhenWithdrawingAgain_ThenReverts() public {
        vm.prank(alice);
        vault.contribute{value: GOAL}();
        vm.prank(owner);
        vault.withdraw();

        vm.prank(owner);
        vm.expectRevert(CommunityVault.AlreadyWithdrawn.selector);
        vault.withdraw();
    }

    function test_GivenGoalNotMet_WhenOwnerWithdraws_ThenReverts() public {
        vm.prank(alice);
        vault.contribute{value: 1 ether}();

        vm.prank(owner);
        vm.expectRevert(CommunityVault.GoalNotReached.selector);
        vault.withdraw();
    }

    function test_GivenNonOwner_WhenWithdrawing_ThenReverts() public {
        vm.prank(alice);
        vault.contribute{value: GOAL}();

        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(OwnableUpgradeable.OwnableUnauthorizedAccount.selector, alice));
        vault.withdraw();
    }

    /* -------------------------------- refund -------------------------------- */

    function test_GivenFailedCampaign_WhenHolderRefunds_ThenBurnsAndReturnsEthAndEmits() public {
        _givenFailedCampaign(alice, 1 ether);
        uint256 balanceBefore = alice.balance;

        vm.expectEmit(true, false, false, true, address(vault));
        emit RefundClaimed(alice, 1 ether);

        vm.prank(alice);
        vault.refund();

        assertEq(alice.balance, balanceBefore + 1 ether);
        assertEq(vault.balanceOf(alice), 0);
        assertEq(vault.totalSupply(), 0);
        assertEq(address(vault).balance, 0);
    }

    function test_GivenAlreadyRefunded_WhenRefundingAgain_ThenReverts() public {
        _givenFailedCampaign(alice, 1 ether);
        vm.prank(alice);
        vault.refund();

        vm.prank(alice);
        vm.expectRevert(CommunityVault.NothingToRefund.selector);
        vault.refund();
    }

    function test_GivenNoTokens_WhenRefunding_ThenReverts() public {
        _givenFailedCampaign(alice, 1 ether);

        // bob never contributed
        vm.prank(bob);
        vm.expectRevert(CommunityVault.NothingToRefund.selector);
        vault.refund();
    }

    function test_GivenDeadlineNotReached_WhenRefunding_ThenReverts() public {
        vm.prank(alice);
        vault.contribute{value: 1 ether}();

        vm.prank(alice);
        vm.expectRevert(CommunityVault.DeadlineNotReached.selector);
        vault.refund();
    }

    function test_GivenGoalMet_WhenRefunding_ThenReverts() public {
        vm.prank(alice);
        vault.contribute{value: GOAL}();
        vm.warp(deadline);

        vm.prank(alice);
        vm.expectRevert(CommunityVault.GoalReached.selector);
        vault.refund();
    }

    function test_GivenTokensTransferredAway_WhenRefunding_ThenOnlyTheHolderCan() public {
        vm.prank(alice);
        vault.contribute{value: 1 ether}();
        vm.prank(alice);
        vault.transfer(bob, 1 ether);
        vm.warp(deadline);

        // alice sold her claim along with the tokens...
        vm.prank(alice);
        vm.expectRevert(CommunityVault.NothingToRefund.selector);
        vault.refund();

        // ...so bob is the one who can cash it in.
        uint256 bobBalanceBefore = bob.balance;
        vm.prank(bob);
        vault.refund();
        assertEq(bob.balance, bobBalanceBefore + 1 ether);
        assertEq(address(vault).balance, 0);
    }

    function test_GivenReentrantReceiver_WhenRefunding_ThenReverts() public {
        ReentrantAttacker attacker = new ReentrantAttacker(vault);
        vm.deal(address(attacker), 1 ether);
        attacker.contribute{value: 1 ether}();
        vm.warp(deadline);

        // The guard reverts the nested refund(), which reverts the attacker's
        // receive(), which makes the whole refund fail. Nothing moves.
        vm.expectRevert(CommunityVault.EthTransferFailed.selector);
        attacker.attack();

        assertEq(vault.balanceOf(address(attacker)), 1 ether);
        assertEq(address(vault).balance, 1 ether);
    }

    /* ------------------------------- getStatus ------------------------------ */

    function test_GivenGoalNotMet_WhenDeadlinePasses_ThenStatusGoesActiveToFailed() public {
        assertEq(uint256(vault.getStatus()), uint256(CommunityVault.Status.Active));

        vm.warp(deadline);

        assertEq(uint256(vault.getStatus()), uint256(CommunityVault.Status.Failed));
    }

    function test_GivenGoalMet_WhenQueryingStatus_ThenSuccessful() public {
        vm.prank(alice);
        vault.contribute{value: GOAL}();

        assertEq(uint256(vault.getStatus()), uint256(CommunityVault.Status.Successful));
    }

    /* -------------------------------- pausing ------------------------------- */

    function test_GivenPaused_WhenContributing_ThenReverts() public {
        vm.prank(owner);
        vault.pause();

        vm.prank(alice);
        vm.expectRevert(PausableUpgradeable.EnforcedPause.selector);
        vault.contribute{value: 1 ether}();
    }

    function test_GivenUnpaused_WhenContributing_ThenSucceeds() public {
        vm.prank(owner);
        vault.pause();
        vm.prank(owner);
        vault.unpause();

        vm.prank(alice);
        vault.contribute{value: 1 ether}();

        assertEq(vault.totalRaised(), 1 ether);
    }

    function test_GivenPausedAndFailedCampaign_WhenRefunding_ThenSucceeds() public {
        _givenFailedCampaign(alice, 1 ether);
        vm.prank(owner);
        vault.pause();

        // pause never blocks the exit
        vm.prank(alice);
        vault.refund();

        assertEq(vault.balanceOf(alice), 0);
    }

    function test_GivenNonOwner_WhenPausing_ThenReverts() public {
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(OwnableUpgradeable.OwnableUnauthorizedAccount.selector, alice));
        vault.pause();
    }

    /* -------------------------------- upgrade ------------------------------- */

    function test_GivenV2Implementation_WhenOwnerUpgrades_ThenStateIsPreserved() public {
        vm.prank(alice);
        vault.contribute{value: 3 ether}();
        CommunityVaultV2 v2Implementation = new CommunityVaultV2();

        vm.prank(owner);
        vault.upgradeToAndCall(address(v2Implementation), "");

        CommunityVaultV2 upgraded = CommunityVaultV2(address(vault));
        assertEq(upgraded.version(), 2);
        assertEq(upgraded.totalRaised(), 3 ether);
        assertEq(upgraded.balanceOf(alice), 3 ether);
        assertEq(upgraded.goal(), GOAL);
        assertEq(upgraded.owner(), owner);
    }

    function test_GivenNonOwner_WhenUpgrading_ThenReverts() public {
        CommunityVaultV2 v2Implementation = new CommunityVaultV2();

        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(OwnableUpgradeable.OwnableUnauthorizedAccount.selector, alice));
        vault.upgradeToAndCall(address(v2Implementation), "");
    }
}
