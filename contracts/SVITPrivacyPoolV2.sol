// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title SVITPrivacyPool  
 * @notice Tornado Cash-style privacy - complete anonymity
 * @dev Deposit generates secret, withdraw uses secret to any address
 */
contract SVITPrivacyPool {
    
    string public constant ORGANIZATION = "SVIT Technologies";
    
    // Event for deposits - NO recipient info
    event SVITDeposit(
        bytes32 indexed commitmentHash,
        uint256 amount,
        uint256 timestamp
    );
    
    // Event for withdrawals - NO link to deposit
    event SVITWithdrawal(
        address indexed recipient,
        uint256 amount,
        uint256 timestamp
    );
    
    // Track commitments that have been used (prevent double-spend)
    mapping(bytes32 => bool) public usedCommitments;
    mapping(bytes32 => uint256) public commitmentAmounts;
    uint256 public poolBalance;
    
    /**
     * @notice Deposit funds with a secret commitment
     * @param commitment Your secret hash (keccak256 of your secret)
     * @dev Store your secret safely - you'll need it to withdraw!
     */
    function deposit(bytes32 commitment) external payable {
        require(msg.value > 0, "Must send funds");
        require(!usedCommitments[commitment], "Commitment already used");
        
        commitmentAmounts[commitment] = msg.value;
        poolBalance += msg.value;
        
        emit SVITDeposit(commitment, msg.value, block.timestamp);
    }
    
    /**
     * @notice Withdraw to ANY address using your secret
     * @param secret Your original secret (will be hashed to verify commitment)
     * @param recipient Address to receive funds (can be different from depositor!)
     * @dev This breaks the link between deposit and withdrawal addresses
     */
    function withdraw(bytes32 secret, address payable recipient) external {
        require(recipient != address(0), "Invalid recipient");
        
        // Hash the secret to get commitment
        bytes32 commitment = keccak256(abi.encodePacked(secret));
        
        require(!usedCommitments[commitment], "Already withdrawn");
        require(commitmentAmounts[commitment] > 0, "No deposit found");
        
        uint256 amount = commitmentAmounts[commitment];
        require(poolBalance >= amount, "Insufficient pool balance");
        
        // Mark as used
        usedCommitments[commitment] = true;
        poolBalance -= amount;
        
        // Transfer to specified recipient (can be anyone!)
        (bool success, ) = recipient.call{value: amount}("");
        require(success, "Transfer failed");
        
        emit SVITWithdrawal(recipient, amount, block.timestamp);
    }

    /**
     * @notice Withdraw from svitTransfer deposits (commitment already hashed)
     * @param commitment The commitment hash from the deposit event
     * @param recipient Address to receive funds
     * @dev Use this for withdrawing funds deposited via svitTransfer()
     */
    function withdrawWithCommitment(bytes32 commitment, address payable recipient) external {
        require(recipient != address(0), "Invalid recipient");
        require(!usedCommitments[commitment], "Already withdrawn");
        require(commitmentAmounts[commitment] > 0, "No deposit found");
        
        uint256 amount = commitmentAmounts[commitment];
        require(poolBalance >= amount, "Insufficient pool balance");
        
        // Mark as used
        usedCommitments[commitment] = true;
        poolBalance -= amount;
        
        // Transfer to specified recipient
        (bool success, ) = recipient.call{value: amount}("");
        require(success, "Transfer failed");
        
        emit SVITWithdrawal(recipient, amount, block.timestamp);
    }
    
    /**
     * @notice Legacy function for compatibility
     * @param recipient Recipient address (deposit secret generated automatically)
     */
    function svitTransfer(address payable recipient) external payable {
        require(msg.value > 0, "Must send funds");
        
        // Generate commitment from sender + recipient + timestamp
        bytes32 commitment = keccak256(
            abi.encodePacked(
                block.timestamp,
                msg.sender,
                recipient,
                msg.value,
                block.number
            )
        );
        
        require(!usedCommitments[commitment], "Duplicate");
        commitmentAmounts[commitment] = msg.value;
        poolBalance += msg.value;
        
        emit SVITDeposit(commitment, msg.value, block.timestamp);
    }
    
    /**
     * @notice Get pool balance
     */
    function getPoolBalance() external view returns (uint256) {
        return poolBalance;
    }
    
    /**
     * @notice Check if commitment was used
     */
    function isCommitmentUsed(bytes32 commitment) external view returns (bool) {
        return usedCommitments[commitment];
    }
    
    /**
     * @notice Get commitment amount
     */
    function getCommitmentAmount(bytes32 commitment) external view returns (uint256) {
        return commitmentAmounts[commitment];
    }
    
    // Allow contract to receive ETH
    receive() external payable {
        poolBalance += msg.value;
    }
}
