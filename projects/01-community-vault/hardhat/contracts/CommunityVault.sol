// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import {ERC20Upgradeable} from "@openzeppelin/contracts-upgradeable/token/ERC20/ERC20Upgradeable.sol";
import {OwnableUpgradeable} from "@openzeppelin/contracts-upgradeable/access/OwnableUpgradeable.sol";
import {ReentrancyGuardUpgradeable} from "@openzeppelin/contracts-upgradeable/utils/ReentrancyGuardUpgradeable.sol";
import {PausableUpgradeable} from "@openzeppelin/contracts-upgradeable/utils/PausableUpgradeable.sol";
import {UUPSUpgradeable} from "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";

// Crowdfunding vault. Contribute ETH -> mint CVT 1:1. Owner withdraws if the
// goal is hit, otherwise CVT holders burn their tokens to get the ETH back.
// UUPS proxy, pause only blocks contributions.
contract CommunityVault is
    ERC20Upgradeable,
    OwnableUpgradeable,
    ReentrancyGuardUpgradeable,
    PausableUpgradeable,
    UUPSUpgradeable
{
    enum Status {
        Active,
        Successful,
        Failed
    }

    uint256 public goal;
    uint256 public deadline;
    uint256 public totalRaised; // never decreases, so this is the goal metric
    mapping(address => uint256) public contributions; // history only; refunds go by token balance
    bool public withdrawn;

    event ContributionReceived(address indexed contributor, uint256 amount);
    event FundsWithdrawn(address indexed owner, uint256 amount);
    event RefundClaimed(address indexed contributor, uint256 amount);

    error DeadlinePassed();
    error DeadlineNotReached();
    error ZeroContribution();
    error GoalNotReached();
    error GoalReached();
    error AlreadyWithdrawn();
    error NothingToRefund();
    error InvalidGoal();
    error InvalidDeadline();
    error EthTransferFailed();

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    function initialize(uint256 _goal, uint256 _deadline, address _initialOwner) external initializer {
        if (_goal == 0) revert InvalidGoal();
        if (_deadline <= block.timestamp) revert InvalidDeadline();

        __ERC20_init("Community Vault Token", "CVT");
        __Ownable_init(_initialOwner);
        __ReentrancyGuard_init();
        __Pausable_init();
        __UUPSUpgradeable_init();

        goal = _goal;
        deadline = _deadline;
    }

    // No guard needed: no external call here (mint has no callback).
    function contribute() external payable whenNotPaused {
        if (block.timestamp >= deadline) revert DeadlinePassed();
        if (totalRaised >= goal) revert GoalReached(); // campaign closes once funded
        if (msg.value == 0) revert ZeroContribution();

        contributions[msg.sender] += msg.value;
        totalRaised += msg.value;
        _mint(msg.sender, msg.value);

        emit ContributionReceived(msg.sender, msg.value);
    }

    function withdraw() external onlyOwner nonReentrant {
        if (totalRaised < goal) revert GoalNotReached();
        if (withdrawn) revert AlreadyWithdrawn();

        withdrawn = true;
        uint256 amount = address(this).balance;
        emit FundsWithdrawn(msg.sender, amount);

        (bool ok,) = msg.sender.call{value: amount}("");
        if (!ok) revert EthTransferFailed();
    }

    function refund() external nonReentrant {
        if (block.timestamp < deadline) revert DeadlineNotReached();
        if (totalRaised >= goal) revert GoalReached();

        uint256 amount = balanceOf(msg.sender);
        if (amount == 0) revert NothingToRefund();

        _burn(msg.sender, amount); // CEI: burn before sending
        emit RefundClaimed(msg.sender, amount);

        (bool ok,) = msg.sender.call{value: amount}("");
        if (!ok) revert EthTransferFailed();
    }

    function getStatus() public view returns (Status) {
        if (totalRaised >= goal) return Status.Successful;
        if (block.timestamp >= deadline) return Status.Failed;
        return Status.Active;
    }

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    function _authorizeUpgrade(address newImplementation) internal override onlyOwner {}
}
