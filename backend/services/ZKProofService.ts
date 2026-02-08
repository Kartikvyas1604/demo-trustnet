/**
 * Zero-Knowledge Proof Generation Service
 * CRUCIAL FOR UNISWAP V4 PRIVACY BOUNTY
 * 
 * Generates ZK-SNARKs proofs using Circom circuits to prove:
 * - Organization membership without revealing employee identity
 * - Transaction amount correctness without revealing actual amount
 */

import { groth16 } from 'snarkjs';
import { ethers } from 'ethers';
import * as fs from 'fs';
import * as path from 'path';

// Types
interface MerkleProof {
    leaf: string;
    pathElements: string[];
    pathIndices: number[];
    root: string;
}

interface MembershipProofInputs {
    secret: string;              // Employee's secret/address (private)
    pathElements: string[];      // Merkle proof siblings (private)
    pathIndices: number[];       // Merkle proof directions (private)
    root: string;                // Organization Merkle root (public)
    nullifier: string;           // Prevents double-spend (public)
}

interface AmountCommitmentInputs {
    amount: string;              // Actual amount (private)
    blinding: string;            // Random blinding factor (private)
    commitment: string;          // hash(amount, blinding) (public)
}

interface GeneratedProof {
    proof: {
        a: [string, string];
        b: [[string, string], [string, string]];
        c: [string, string];
    };
    publicSignals: string[];
}

/**
 * ZK Proof Service
 * Generates privacy-preserving proofs for transactions
 */
export class ZKProofService {
    private readonly CIRCUITS_PATH: string;
    private readonly BUILD_PATH: string;

    constructor() {
        this.CIRCUITS_PATH = path.join(__dirname, '../../circuits');
        this.BUILD_PATH = path.join(this.CIRCUITS_PATH, 'build');
    }

    /**
     * Generate membership proof for organization
     * Proves "I am a member of organization X" without revealing identity
     */
    async generateMembershipProof(
        employeeAddress: string,
        organizationId: string
    ): Promise<GeneratedProof> {
        console.log(`🔐 Generating membership proof for ${employeeAddress}`);

        // Step 1: Get organization's Merkle tree
        const merkleTree = await this.getOrganizationMerkleTree(organizationId);

        // Step 2: Find employee's leaf in tree
        const leafIndex = await this.findEmployeeLeaf(employeeAddress, merkleTree);
        if (leafIndex === -1) {
            throw new Error(`Employee ${employeeAddress} not found in organization ${organizationId}`);
        }

        // Step 3: Generate Merkle proof
        const merkleProof = this.generateMerkleProof(merkleTree, leafIndex);

        // Step 4: Compute secret from employee address
        const secret = ethers.utils.keccak256(employeeAddress);

        // Step 5: Generate nullifier (unique per transaction)
        const nullifier = ethers.utils.keccak256(
            ethers.utils.defaultAbiCoder.encode(
                ['bytes32', 'uint256'],
                [secret, Date.now()]
            )
        );

        // Step 6: Prepare circuit inputs
        const inputs: MembershipProofInputs = {
            secret: this.hexToBigInt(secret),
            pathElements: merkleProof.pathElements.map(this.hexToBigInt),
            pathIndices: merkleProof.pathIndices,
            root: this.hexToBigInt(merkleProof.root),
            nullifier: this.hexToBigInt(nullifier),
        };

        // Step 7: Generate proof using snarkjs
        console.log(`   🔨 Generating ZK proof (this may take 1-3 seconds)...`);
        const startTime = Date.now();

        const { proof, publicSignals } = await groth16.fullProve(
            inputs,
            path.join(this.BUILD_PATH, 'membership_proof/membership_proof_js/membership_proof.wasm'),
            path.join(this.BUILD_PATH, 'membership_proof/membership_proof.zkey')
        );

        const elapsed = Date.now() - startTime;
        console.log(`   ✅ Proof generated in ${elapsed}ms`);

        // Step 8: Format proof for Solidity
        const solidityProof = await this.formatProofForSolidity(proof, publicSignals);

        // Step 9: Verify proof locally before submitting
        const isValid = await this.verifyMembershipProof(solidityProof, publicSignals);
        if (!isValid) {
            throw new Error('Generated proof failed local verification');
        }

        console.log(`   ✅ Proof verified locally`);

        return solidityProof;
    }

    /**
     * Generate amount commitment proof
     * Proves "This commitment contains amount X" without revealing X
     */
    async generateAmountCommitment(
        amount: string
    ): Promise<{ proof: GeneratedProof; commitment: string; blinding: string }> {
        console.log(`🔐 Generating amount commitment for ${amount}`);

        // Generate random blinding factor
        const blinding = ethers.utils.randomBytes(32);
        const blindingHex = ethers.utils.hexlify(blinding);

        // Compute commitment = hash(amount, blinding)
        const commitment = ethers.utils.keccak256(
            ethers.utils.defaultAbiCoder.encode(
                ['uint256', 'bytes32'],
                [amount, blindingHex]
            )
        );

        // Prepare circuit inputs
        const inputs: AmountCommitmentInputs = {
            amount: amount,
            blinding: this.hexToBigInt(blindingHex),
            commitment: this.hexToBigInt(commitment),
        };

        // Generate proof
        const { proof, publicSignals } = await groth16.fullProve(
            inputs,
            path.join(this.BUILD_PATH, 'amount_commitment/amount_commitment_js/amount_commitment.wasm'),
            path.join(this.BUILD_PATH, 'amount_commitment/amount_commitment.zkey')
        );

        const solidityProof = await this.formatProofForSolidity(proof, publicSignals);

        return {
            proof: solidityProof,
            commitment,
            blinding: blindingHex,
        };
    }

    /**
     * Verify membership proof locally
     */
    private async verifyMembershipProof(
        proof: GeneratedProof,
        publicSignals: string[]
    ): Promise<boolean> {
        const vkeyPath = path.join(
            this.BUILD_PATH,
            'membership_proof/verification_key.json'
        );

        const vkey = JSON.parse(fs.readFileSync(vkeyPath, 'utf-8'));

        return await groth16.verify(vkey, publicSignals, proof);
    }

    /**
     * Format proof for Solidity verifier contract
     */
    private async formatProofForSolidity(
        proof: any,
        publicSignals: string[]
    ): Promise<GeneratedProof> {
        return {
            proof: {
                a: [proof.pi_a[0], proof.pi_a[1]],
                b: [
                    [proof.pi_b[0][1], proof.pi_b[0][0]],
                    [proof.pi_b[1][1], proof.pi_b[1][0]],
                ],
                c: [proof.pi_c[0], proof.pi_c[1]],
            },
            publicSignals: publicSignals,
        };
    }

    /**
     * Get organization's Merkle tree
     * In production, load from MongoDB
     */
    private async getOrganizationMerkleTree(organizationId: string): Promise<string[]> {
        // Mock Merkle tree with 16 employees
        // In production, query from database
        const employees = [
            '0x1111111111111111111111111111111111111111',
            '0x2222222222222222222222222222222222222222',
            '0x3333333333333333333333333333333333333333',
            // ... more employees
        ];

        // Hash each employee address to get leaves
        const leaves = employees.map(addr =>
            ethers.utils.keccak256(addr)
        );

        // Build full Merkle tree (simplified for demo)
        return leaves;
    }

    /**
     * Find employee's position in Merkle tree
     */
    private async findEmployeeLeaf(
        employeeAddress: string,
        leaves: string[]
    ): Promise<number> {
        const employeeLeaf = ethers.utils.keccak256(employeeAddress);
        return leaves.findIndex(leaf => leaf === employeeLeaf);
    }

    /**
     * Generate Merkle proof for a leaf
     */
    private generateMerkleProof(leaves: string[], index: number): MerkleProof {
        // Simplified Merkle proof generation
        // In production, use a proper Merkle tree library

        const pathElements: string[] = [];
        const pathIndices: number[] = [];

        let currentIndex = index;
        let currentLevel = [...leaves];

        // Build proof up the tree
        while (currentLevel.length > 1) {
            const isLeft = currentIndex % 2 === 0;
            const siblingIndex = isLeft ? currentIndex + 1 : currentIndex - 1;

            // Add sibling to proof
            if (siblingIndex < currentLevel.length) {
                pathElements.push(currentLevel[siblingIndex]);
                pathIndices.push(isLeft ? 0 : 1);
            } else {
                // No sibling (odd number of nodes), duplicate current
                pathElements.push(currentLevel[currentIndex]);
                pathIndices.push(0);
            }

            // Move up to next level
            const nextLevel: string[] = [];
            for (let i = 0; i < currentLevel.length; i += 2) {
                const left = currentLevel[i];
                const right = i + 1 < currentLevel.length ? currentLevel[i + 1] : left;
                const parent = ethers.utils.keccak256(
                    ethers.utils.defaultAbiCoder.encode(['bytes32', 'bytes32'], [left, right])
                );
                nextLevel.push(parent);
            }

            currentLevel = nextLevel;
            currentIndex = Math.floor(currentIndex / 2);
        }

        const root = currentLevel[0];

        return {
            leaf: leaves[index],
            pathElements,
            pathIndices,
            root,
        };
    }

    /**
     * Convert hex string to BigInt for circuit input
     */
    private hexToBigInt(hex: string): string {
        return BigInt(hex).toString();
    }

    /**
     * Encode proof for contract call
     */
    encodeProofForContract(proof: GeneratedProof): string {
        return ethers.utils.defaultAbiCoder.encode(
            ['tuple(uint256[2] a, uint256[2][2] b, uint256[2] c, uint256[2] publicSignals)'],
            [{
                a: proof.proof.a,
                b: proof.proof.b,
                c: proof.proof.c,
                publicSignals: proof.publicSignals,
            }]
        );
    }
}

export default ZKProofService;
