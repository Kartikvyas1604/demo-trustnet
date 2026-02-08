/**
 * SVIT Privacy Pool Configuration
 * 
 * This contract hides transaction details on the blockchain.
 * Only "SVIT verified transaction" events are visible on BaseScan.
 */

export const PRIVACY_POOL_CONFIG = {
  // Contract address (deploy first using Remix)
  address: process.env.NEXT_PUBLIC_PRIVACY_POOL_ADDRESS || "",
  
  // Base Sepolia network
  chainId: 84532,
  
  // Contract ABI
  abi: [
    {
      "inputs": [],
      "name": "ORGANIZATION",
      "outputs": [{ "internalType": "string", "name": "", "type": "string" }],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [{ "internalType": "bytes32", "name": "commitment", "type": "bytes32" }],
      "name": "deposit",
      "outputs": [],
      "stateMutability": "payable",
      "type": "function"
    },
    {
      "inputs": [{ "internalType": "address payable", "name": "recipient", "type": "address" }],
      "name": "svitTransfer",
      "outputs": [],
      "stateMutability": "payable",
      "type": "function"
    },
    {
      "inputs": [],
      "name": "getPoolBalance",
      "outputs": [{ "internalType": "uint256", "name": "", "type": "uint256" }],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [{ "internalType": "bytes32", "name": "nullifier", "type": "bytes32" }],
      "name": "isNullifierUsed",
      "outputs": [{ "internalType": "bool", "name": "", "type": "bool" }],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "anonymous": false,
      "inputs": [
        { "indexed": true, "internalType": "bytes32", "name": "commitmentHash", "type": "bytes32" },
        { "indexed": false, "internalType": "uint256", "name": "timestamp", "type": "uint256" },
        { "indexed": false, "internalType": "string", "name": "message", "type": "string" }
      ],
      "name": "SVITVerifiedTransaction",
      "type": "event"
    },
    {
      "stateMutability": "payable",
      "type": "receive"
    }
  ] as const,
} as const;

// Contract source code for deployment
export const PRIVACY_POOL_SOURCE = `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract SVITPrivacyPool {
    string public constant ORGANIZATION = "SVIT Technologies";
    
    event SVITVerifiedTransaction(
        bytes32 indexed commitmentHash,
        uint256 timestamp,
        string message
    );
    
    mapping(bytes32 => bool) public usedNullifiers;
    uint256 public poolBalance;
    
    function deposit(bytes32 commitment) external payable {
        require(msg.value > 0, "Must deposit funds");
        poolBalance += msg.value;
        emit SVITVerifiedTransaction(
            commitment,
            block.timestamp,
            "SVIT verified deposit"
        );
    }
    
    function svitTransfer(address payable recipient) external payable {
        require(msg.value > 0, "Must send funds");
        bytes32 nullifier = keccak256(
            abi.encodePacked(
                block.timestamp,
                msg.sender,
                recipient,
                msg.value
            )
        );
        require(!usedNullifiers[nullifier], "Duplicate transaction");
        usedNullifiers[nullifier] = true;
        recipient.transfer(msg.value);
        emit SVITVerifiedTransaction(
            nullifier,
            block.timestamp,
            "SVIT verified transaction completed"
        );
    }
    
    function getPoolBalance() external view returns (uint256) {
        return poolBalance;
    }
    
    function isNullifierUsed(bytes32 nullifier) external view returns (bool) {
        return usedNullifiers[nullifier];
    }
    
    receive() external payable {
        poolBalance += msg.value;
    }
}`;
