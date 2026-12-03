// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title MockAgentID
/// @notice TEST-ONLY stand-in for the SPACE ID Agent ID registry (ERC-721).
///         Implements only balanceOf, which is all AgentWatchRegistry reads.
///         NEVER deploy this on mainnet. On BSC testnet it stands in for the
///         real registry, which does not exist at the mainnet address there.
contract MockAgentID {
    mapping(address => uint256) public balanceOf;

    function give(address account) external {
        balanceOf[account] = 1;
    }

    function take(address account) external {
        balanceOf[account] = 0;
    }
}
